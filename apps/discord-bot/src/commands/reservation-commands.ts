import type { RpcReservationSpot } from "@lootlog/rpc/api";
import {
  ActionRowBuilder,
  StringSelectMenuBuilder,
  escapeMarkdown,
  type MessageActionRowComponentBuilder,
} from "discord.js";
import { Clock, Effect } from "effect";
import { BotConfig } from "#src/config/bot-config";
import { guildCommand, visibilityOption } from "./command-builders.js";
import { COMMAND_TEXT } from "./command-messages.js";
import { memberSession } from "./lootlog-client.js";
import {
  choice,
  discordTime,
  lootlogEmbed,
  MAX_AUTOCOMPLETE_CHOICES,
  openInLootlog,
  type ComponentHandler,
  type SlashCommand,
} from "./slash-command.js";

const SHOWN_RESERVATIONS = 15;

const SHOWN_SPOTS = 20;

const RESERVATION_CANCEL_PREFIX = "ll:res:cancel";

type Spot = typeof RpcReservationSpot.Type;

const spotState = (spot: Spot) => {
  const current = spot.currentReservation;
  const next = spot.nextReservation;

  const state = current
    ? COMMAND_TEXT.reservations.taken(
        escapeMarkdown(current.author.displayName),
        discordTime(current.endsAt, "t"),
      )
    : COMMAND_TEXT.reservations.free;

  return next
    ? `${state}\n${COMMAND_TEXT.reservations.next(escapeMarkdown(next.author.displayName), discordTime(next.startsAt))}`
    : state;
};

const MARGONEM_TZ = "Europe/Warsaw";

const warsawDateParts = (date: Date) => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: MARGONEM_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const read = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value ?? 0);

  return {
    year: read("year"),
    month: read("month"),
    day: read("day"),
    hour: read("hour") % 24,
    minute: read("minute"),
  };
};

const warsawWallTimeToUtc = (
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
): Date => {
  const utcGuess = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  const actual = warsawDateParts(new Date(utcGuess));

  const actualAsUtc = Date.UTC(
    actual.year,
    actual.month - 1,
    actual.day,
    actual.hour,
    actual.minute,
    0,
    0,
  );

  return new Date(utcGuess - (actualAsUtc - utcGuess));
};

const parseStartTime = (raw: string | null, nowMs: number): Date | null => {
  if (!raw || raw.trim().toLowerCase() === "teraz") {
    const step = 15 * 60_000;

    return new Date(Math.ceil(nowMs / step) * step);
  }

  const trimmed = raw.trim();
  const offsetMatch = /^\+(\d+)(m|h)$/i.exec(trimmed);

  if (offsetMatch) {
    const amount = Number(offsetMatch[1]);
    const unit = offsetMatch[2]?.toLowerCase() === "h" ? 60 : 1;
    const step = 15 * 60_000;

    return new Date(Math.ceil((nowMs + amount * unit * 60_000) / step) * step);
  }

  const clockMatch = /^(\d{1,2}):(\d{2})$/.exec(trimmed);

  if (clockMatch) {
    const hours = Number(clockMatch[1]);
    const minutes = Number(clockMatch[2]);

    if (hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59) {
      const today = warsawDateParts(new Date(nowMs));

      let candidate = warsawWallTimeToUtc(
        today.year,
        today.month,
        today.day,
        hours,
        minutes,
      );

      if (candidate.getTime() < nowMs - 60_000) {
        candidate = warsawWallTimeToUtc(
          today.year,
          today.month,
          today.day + 1,
          hours,
          minutes,
        );
      }

      return candidate;
    }
  }

  const parsed = new Date(trimmed);

  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

export const reservationsCommand: SlashCommand = {
  definition: guildCommand("rezerwacje", COMMAND_TEXT.reservations.description)
    .addSubcommand((subcommand) =>
      subcommand
        .setName("moje")
        .setDescription(COMMAND_TEXT.reservations.mineDescription),
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName("miejsca")
        .setDescription(COMMAND_TEXT.reservations.spotsDescription)
        .addBooleanOption(visibilityOption),
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName("zarezerwuj")
        .setDescription("Zarezerwuj wybrane expowisko prosto z Discorda")
        .addStringOption((opt) =>
          opt
            .setName("miejsce")
            .setDescription("Expowisko z listy Lootloga")
            .setRequired(true)
            .setAutocomplete(true),
        )
        .addIntegerOption((opt) =>
          opt
            .setName("czas")
            .setDescription("Czas trwania w minutach (np. 60, 120)")
            .setRequired(true)
            .setMinValue(15)
            .setMaxValue(720),
        )
        .addStringOption((opt) =>
          opt
            .setName("start")
            .setDescription(
              "Początek: teraz, +30m, +1h lub HH:MM (domyślnie teraz)",
            ),
        )
        .addStringOption((opt) =>
          opt
            .setName("komentarz")
            .setDescription("Opcjonalny komentarz do rezerwacji"),
        ),
    )
    .toJSON(),
  autocomplete: (invocation) =>
    Effect.gen(function* () {
      const session = yield* memberSession(invocation);
      const spots = yield* session.api.listGuildReservationSpots;
      const query = invocation.focused.value.trim().toLowerCase();

      return spots
        .flatMap((spot) => {
          if (
            spot.id === undefined ||
            (query.length > 0 && !spot.name.toLowerCase().includes(query))
          ) {
            return [];
          }

          return [choice(`${spot.name} (${spot.level} lvl)`, spot.id)];
        })
        .slice(0, MAX_AUTOCOMPLETE_CHOICES);
    }).pipe(Effect.catchTag("CommandFailure", () => Effect.succeed([]))),
  run: (invocation) =>
    Effect.gen(function* () {
      const { webAppUrl } = yield* BotConfig;
      const session = yield* memberSession(invocation);

      const openButtons = openInLootlog(
        webAppUrl,
        session.guildId,
        "/reservations",
      );

      if (invocation.options.subcommand === "zarezerwuj") {
        const spotId = invocation.options.string("miejsce") ?? "";
        const durationMinutes = invocation.options.integer?.("czas") ?? 60;
        const nowMs = yield* Clock.currentTimeMillis;
        const start = parseStartTime(invocation.options.string("start"), nowMs);
        const comment = invocation.options.string("komentarz") ?? undefined;

        if (!spotId || !start) {
          return {
            content:
              "⚠️ Podaj poprawne miejsce z podpowiedzi oraz godzinę rozpoczęcia (`teraz`, `+30m` albo `HH:MM`).",
            ephemeral: true,
          };
        }

        const end = new Date(start.getTime() + durationMinutes * 60_000);

        const created = yield* session.api.createGuildReservation({
          spotId,
          startsAt: start.toISOString(),
          endsAt: end.toISOString(),
          comment,
          reminderMinutesBefore: 15,
        });

        return {
          content: COMMAND_TEXT.actions.reservationCreated(
            escapeMarkdown(created.spotName),
            discordTime(created.startsAt, "f"),
            discordTime(created.endsAt, "t"),
          ),
          components: openButtons,
          ephemeral: true,
        };
      }

      if (invocation.options.subcommand === "moje") {
        const { items } = yield* session.api.listUserReservations("upcoming");

        const shown = items.slice(0, SHOWN_RESERVATIONS);

        const lines = shown.map(
          (reservation) =>
            `**${escapeMarkdown(reservation.spotName)}** — ${discordTime(reservation.startsAt, "f")} – ${discordTime(reservation.endsAt, "t")}${reservation.sourceOrganization.isCurrent ? "" : ` · ${escapeMarkdown(reservation.sourceOrganization.name)}`}`,
        );

        const cancellable = shown.filter(
          (item) => item.id !== undefined && item.canCancel !== false,
        );

        const components: ActionRowBuilder<MessageActionRowComponentBuilder>[] =
          [];

        if (cancellable.length > 0) {
          components.push(
            new ActionRowBuilder<MessageActionRowComponentBuilder>().addComponents(
              new StringSelectMenuBuilder()
                .setCustomId(RESERVATION_CANCEL_PREFIX)
                .setPlaceholder("Anuluj wybraną rezerwację…")
                .addOptions(
                  cancellable.slice(0, 25).map((item) => ({
                    label: `${item.spotName}`.slice(0, 100),
                    description:
                      `${new Date(item.startsAt).toLocaleString("pl-PL", { timeZone: MARGONEM_TZ })}`.slice(
                        0,
                        100,
                      ),
                    value: String(item.id),
                  })),
                ),
            ),
          );
        }

        components.push(...openButtons);

        return {
          embeds: [
            lootlogEmbed(COMMAND_TEXT.reservations.mineTitle).setDescription(
              lines.length === 0
                ? COMMAND_TEXT.reservations.mineEmpty
                : lines.join("\n"),
            ),
          ],
          components,
        };
      }

      const spots = yield* session.api.listGuildReservationSpots;

      const lines = spots
        .slice(0, SHOWN_SPOTS)
        .map(
          (spot) =>
            `**${escapeMarkdown(spot.name)}** (${spot.level}) — ${spotState(spot)}`,
        );

      return {
        embeds: [
          lootlogEmbed(COMMAND_TEXT.reservations.spotsTitle).setDescription(
            lines.length === 0
              ? COMMAND_TEXT.reservations.spotsEmpty
              : lines.join("\n"),
          ),
        ],
        components: openButtons,
      };
    }),
};

export const reservationCancelComponentHandler: ComponentHandler = {
  prefix: RESERVATION_CANCEL_PREFIX,
  run: (invocation) =>
    Effect.gen(function* () {
      const session = yield* memberSession(invocation);
      const id = Number(invocation.values[0]);

      if (!Number.isInteger(id) || id <= 0) {
        return {
          content: "⚠️ Nie udało się rozpoznać wybranej rezerwacji.",
          ephemeral: true,
        };
      }

      yield* session.api.deleteUserReservation(id);

      return {
        content: COMMAND_TEXT.actions.reservationCancelled,
        ephemeral: true,
      };
    }),
};
