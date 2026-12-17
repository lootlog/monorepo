import type {
  RpcEventRankingEntry,
  RpcEventSummary,
  RpcEventWrapped,
} from "@lootlog/rpc/api";
import {
  ActionRowBuilder,
  AttachmentBuilder,
  StringSelectMenuBuilder,
  escapeMarkdown,
  type MessageActionRowComponentBuilder,
  type SlashCommandSubcommandBuilder,
} from "discord.js";
import { Array, Clock, Effect, Match } from "effect";
import { BotConfig } from "#src/config/bot-config";
import { guildCommand, visibilityOption } from "./command-builders.js";
import { COMMAND_TEXT } from "./command-messages.js";
import {
  memberSession,
  type CommandFailure,
  type MemberSession,
} from "./lootlog-client.js";
import {
  choice,
  discordTime,
  lootlogEmbed,
  MAX_AUTOCOMPLETE_CHOICES,
  openInLootlog,
  npcTypeColor,
  rankedLines,
  type CommandInvocation,
  type CommandReply,
  type ComponentHandler,
  type SlashCommand,
} from "./slash-command.js";
import { PRODUCT_LOCALE } from "@lootlog/domain/locale";

const RANKING_PER_HERO = 10;

const MAX_RANKING_FIELDS = 24;

const MAX_RANKING_FIELD_CHARACTERS = 5500;

const MAX_FIELD_NAME_LENGTH = 256;

const EVENT_OPTION = "event";

const EVENT_COLOR = npcTypeColor("EVENT_HERO");

const EVENT_MAP_TOGGLE_PREFIX = "ll:ev:map";

const EVENT_WRAPPED_FILE = "event-wrapped.png";

type LootlogEvent = typeof RpcEventSummary.Type;

const startedAt = (event: LootlogEvent) =>
  new Date(event.startsAt ?? event.createdAt).getTime();

const selectEvent = (
  events: ReadonlyArray<LootlogEvent>,
  chosenId: string | null,
) => {
  if (chosenId !== null) return events.find((event) => event.id === chosenId);

  const latestFirst = [...events].sort(
    (left, right) => startedAt(right) - startedAt(left),
  );

  return latestFirst.find((event) => event.active) ?? latestFirst[0];
};

const numberFormat = new Intl.NumberFormat(PRODUCT_LOCALE, {
  maximumFractionDigits: 1,
});

const leaderLine = (
  label: string,
  leader: (typeof RpcEventWrapped.Type)["leaders"]["topHunter"],
  format: (value: number) => string,
) =>
  leader.winner
    ? `${label}: **${escapeMarkdown(leader.winner.member.name)}** (${format(leader.winner.primaryValue)})`
    : null;

const readRanking = (session: MemberSession, event: LootlogEvent) =>
  session.api.getEventRanking(event.id);

const rankingReply = (
  session: MemberSession,
  event: LootlogEvent,
  ownDiscordId: string,
): Effect.Effect<CommandReply, CommandFailure> =>
  Effect.gen(function* () {
    const ranking = yield* readRanking(session, event);

    const heroNames = [
      ...new Set([
        ...event.heroNpcs.map((hero) => hero.npcName),
        ...ranking.map((entry) => entry.heroNpcName),
      ]),
    ];

    const heroFields = heroNames.flatMap((heroName) => {
      const entries = ranking.filter((entry) => entry.heroNpcName === heroName);

      return entries.length === 0
        ? []
        : [
            {
              name: heroName.slice(0, MAX_FIELD_NAME_LENGTH),
              value: rankedLines(entries, {
                limit: RANKING_PER_HERO,
                name: (entry) => escapeMarkdown(entry.member.name),
                detail: (entry) =>
                  COMMAND_TEXT.events.points(
                    entry.totalPoints,
                    entry.totalKills,
                  ),
                isOwn: (entry) => entry.member.id === session.memberId,
                ownDiscordId,
              }).join("\n"),
            },
          ];
    });

    const fields: typeof heroFields = [];
    let characters = 0;

    for (const field of heroFields) {
      const size = field.name.length + field.value.length;

      if (
        fields.length === MAX_RANKING_FIELDS ||
        characters + size > MAX_RANKING_FIELD_CHARACTERS
      )
        break;

      fields.push(field);
      characters += size;
    }

    const embed = lootlogEmbed(
      COMMAND_TEXT.events.rankingTitle(event.name),
      EVENT_COLOR,
    );

    if (fields.length === 0)
      embed.setDescription(COMMAND_TEXT.events.rankingEmpty);
    else {
      embed.addFields(fields);

      if (!ranking.some((entry) => entry.member.id === session.memberId))
        embed.setDescription(`_${COMMAND_TEXT.events.ownMissing}_`);
    }

    if (heroFields.length > fields.length)
      embed.setFooter({
        text: COMMAND_TEXT.events.moreHeroes(heroFields.length - fields.length),
      });

    return { embeds: [embed] };
  });

const statusReply = (
  session: MemberSession,
  event: LootlogEvent,
): Effect.Effect<CommandReply, CommandFailure> =>
  Effect.gen(function* () {
    const timers = yield* session.api.getEventTimers(event.id, event.world);

    const now = yield* Clock.currentTimeMillis;

    const heroLines = event.heroNpcs.map((hero) => {
      const timer = timers.find(
        (candidate) =>
          candidate.npcId === hero.npcId &&
          new Date(candidate.maxSpawnTime).getTime() > now,
      );

      const window = timer
        ? `${discordTime(timer.minSpawnTime)} – ${discordTime(timer.maxSpawnTime, "t")}`
        : COMMAND_TEXT.events.noTimer;

      const state = !timer
        ? "⚪"
        : new Date(timer.minSpawnTime).getTime() <= now
          ? "🟢"
          : "⏳";

      const level = hero.npcLvl === null ? "" : ` (${hero.npcLvl})`;

      return `${state} **${escapeMarkdown(hero.npcName)}**${level} — ${window}`;
    });

    const period = [event.startsAt, event.endsAt]
      .map((date) => (date ? discordTime(date, "f") : "…"))
      .join(" – ");

    return {
      embeds: [
        lootlogEmbed(COMMAND_TEXT.events.statusTitle(event.name), EVENT_COLOR)
          .setDescription(
            `${event.active ? COMMAND_TEXT.events.activeBadge : COMMAND_TEXT.events.finishedBadge} · 🌍 ${escapeMarkdown(event.world)}\n📅 ${period}`,
          )
          .addFields({
            name: COMMAND_TEXT.events.heroes,
            value:
              heroLines.length === 0
                ? COMMAND_TEXT.events.noHeroes
                : heroLines.join("\n"),
          }),
      ],
    };
  });

const memberTotals = (
  ranking: ReadonlyArray<typeof RpcEventRankingEntry.Type>,
) =>
  Object.entries(Array.groupBy(ranking, (entry) => String(entry.member.id)))
    .map(([memberId, entries]) => ({
      memberId: Number(memberId),
      points: entries.reduce((sum, entry) => sum + entry.totalPoints, 0),
      kills: entries.reduce((sum, entry) => sum + entry.totalKills, 0),
    }))
    .sort((left, right) => right.points - left.points);

const summaryReply = (
  session: MemberSession,
  event: LootlogEvent,
): Effect.Effect<CommandReply, CommandFailure> =>
  Effect.gen(function* () {
    const [wrapped, ranking, cardBytes] = yield* Effect.all(
      [
        session.api.getEventWrapped(event.id),
        readRanking(session, event),
        session.api
          .getEventWrappedCard(event.id)
          .pipe(Effect.catchTag("CommandFailure", () => Effect.succeed(null))),
      ],
      { concurrency: "unbounded" },
    );

    const text = COMMAND_TEXT.events.summary;
    const { overview, leaders } = wrapped;

    const leaderLines = [
      leaderLine(text.topHunter, leaders.topHunter, numberFormat.format),
      leaderLine(text.topScorer, leaders.topScorer, numberFormat.format),
      leaderLine(
        text.longestDuty,
        leaders.longestDuty,
        (seconds) => `${numberFormat.format(seconds / 3600)} h`,
      ),
    ].filter((line) => line !== null);

    const embed = lootlogEmbed(
      COMMAND_TEXT.events.summaryTitle(event.name),
      EVENT_COLOR,
    ).addFields(
      { name: text.kills, value: String(overview.totalKills), inline: true },
      {
        name: text.participants,
        value: String(overview.participantCount),
        inline: true,
      },
      {
        name: text.points,
        value: numberFormat.format(overview.totalPoints),
        inline: true,
      },
      {
        name: text.coverage,
        value: `${numberFormat.format(overview.coveragePercentage)}%`,
        inline: true,
      },
      { name: text.loots, value: String(overview.totalLoots), inline: true },
    );

    if (leaderLines.length > 0)
      embed.addFields({ name: text.leaders, value: leaderLines.join("\n") });

    const totals = memberTotals(ranking);

    const own = totals.findIndex(
      ({ memberId }) => memberId === session.memberId,
    );

    const ownTotal = totals[own];

    embed.addFields({
      name: text.own,
      value: ownTotal
        ? text.ownResult(
            own + 1,
            totals.length,
            numberFormat.format(ownTotal.points),
            ownTotal.kills,
          )
        : COMMAND_TEXT.events.ownMissing,
    });

    const files = cardBytes
      ? [
          new AttachmentBuilder(Buffer.from(cardBytes), {
            name: EVENT_WRAPPED_FILE,
          }),
        ]
      : [];

    if (cardBytes) embed.setImage(`attachment://${EVENT_WRAPPED_FILE}`);

    return { embeds: [embed], files };
  });

const mapsReply = (
  session: MemberSession,
  event: LootlogEvent,
  webAppUrl: string,
): Effect.Effect<CommandReply, CommandFailure> =>
  Effect.gen(function* () {
    const heroes = yield* session.api.listEventMaps(event.id);

    const allMaps = heroes.flatMap((hero) =>
      hero.maps.map((map) => ({ hero, map })),
    );

    if (allMaps.length === 0) {
      return {
        embeds: [
          lootlogEmbed(
            COMMAND_TEXT.actions.eventMapsTitle(event.name),
            EVENT_COLOR,
          ).setDescription(COMMAND_TEXT.actions.eventMapsEmpty),
        ],
        components: openInLootlog(
          webAppUrl,
          session.guildId,
          `/events/${encodeURIComponent(event.id)}`,
        ),
      };
    }

    const embed = lootlogEmbed(
      COMMAND_TEXT.actions.eventMapsTitle(event.name),
      EVENT_COLOR,
    );

    for (const hero of heroes.slice(0, 10)) {
      if (hero.maps.length === 0) continue;

      const lines = hero.maps.slice(0, 12).map((map) => {
        const assigned = map.assignedMembers
          .map((member) =>
            member.id === session.memberId
              ? `**${escapeMarkdown(member.name)}**`
              : escapeMarkdown(member.name),
          )
          .join(", ");

        return `${map.assignedMembers.length > 0 ? "🟢" : "⚪"} **${escapeMarkdown(map.mapName)}** — ${assigned || "_wolna_"}`;
      });

      embed.addFields({
        name: `${hero.npcName}${hero.npcLvl ? ` (${hero.npcLvl})` : ""}`.slice(
          0,
          MAX_FIELD_NAME_LENGTH,
        ),
        value: lines.join("\n").slice(0, 1024),
      });
    }

    const selectRow =
      new ActionRowBuilder<MessageActionRowComponentBuilder>().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId(`${EVENT_MAP_TOGGLE_PREFIX}:${event.id}`)
          .setPlaceholder("Przypisz się lub wypisz z mapy…")
          .addOptions(
            allMaps.slice(0, 25).map(({ hero, map }) => ({
              label: map.mapName.slice(0, 100),
              description:
                `${hero.npcName} · ${map.assignedMembers.length} przypisanych`.slice(
                  0,
                  100,
                ),
              value: `toggle:${map.id}`,
            })),
          ),
      );

    return {
      embeds: [embed],
      components: [
        selectRow,
        ...openInLootlog(
          webAppUrl,
          session.guildId,
          `/events/${encodeURIComponent(event.id)}`,
        ),
      ],
    };
  });

const eventSubcommand =
  (name: string, description: string) =>
  (subcommand: SlashCommandSubcommandBuilder) =>
    subcommand
      .setName(name)
      .setDescription(description)
      .addStringOption((option) =>
        option
          .setName(EVENT_OPTION)
          .setDescription(COMMAND_TEXT.events.eventOption)
          .setAutocomplete(true),
      )
      .addBooleanOption(visibilityOption);

const readEvents = (session: MemberSession) => session.api.listGuildEvents;

export const eventCommand: SlashCommand = {
  definition: guildCommand("event", COMMAND_TEXT.events.description)
    .addSubcommand(
      eventSubcommand("ranking", COMMAND_TEXT.events.rankingDescription),
    )
    .addSubcommand(
      eventSubcommand("status", COMMAND_TEXT.events.statusDescription),
    )
    .addSubcommand(
      eventSubcommand("podsumowanie", COMMAND_TEXT.events.summaryDescription),
    )
    .addSubcommand(
      eventSubcommand("mapy", COMMAND_TEXT.actions.eventMapsDescription),
    )
    .toJSON(),
  autocomplete: (invocation) =>
    Effect.gen(function* () {
      const session = yield* memberSession(invocation);
      const events = yield* readEvents(session);
      const query = invocation.focused.value.toLowerCase();

      return [...events]
        .sort((left, right) => startedAt(right) - startedAt(left))
        .filter((event) => event.name.toLowerCase().includes(query))
        .slice(0, MAX_AUTOCOMPLETE_CHOICES)
        .map((event) =>
          choice(
            `${event.name} · ${event.world}${event.active ? ` (${COMMAND_TEXT.events.active.toLowerCase()})` : ""}`,
            event.id,
          ),
        );
    }),
  run: (invocation: CommandInvocation) =>
    Effect.gen(function* () {
      const { webAppUrl } = yield* BotConfig;
      const session = yield* memberSession(invocation);
      const events = yield* readEvents(session);
      const chosenId = invocation.options.string(EVENT_OPTION);
      const event = selectEvent(events, chosenId);

      if (!event)
        return {
          content:
            chosenId === null
              ? COMMAND_TEXT.events.none
              : COMMAND_TEXT.events.notFound,
        };

      const subcommand = invocation.options.subcommand;

      if (subcommand === "mapy") {
        return yield* mapsReply(session, event, webAppUrl);
      }

      const reply = Match.value(subcommand).pipe(
        Match.when("status", () => statusReply),
        Match.when("podsumowanie", () => summaryReply),
        Match.orElse(
          () => (session: MemberSession, event: LootlogEvent) =>
            rankingReply(session, event, invocation.discordId),
        ),
      );

      const result = yield* reply(session, event).pipe(
        Effect.catchIf(
          (failure) =>
            subcommand === "podsumowanie" && failure.reason === "not-found",
          () =>
            Effect.succeed({
              content: COMMAND_TEXT.events.summaryUnavailable,
            }),
        ),
      );

      return {
        ...result,
        components: openInLootlog(
          webAppUrl,
          session.guildId,
          `/events/${encodeURIComponent(event.id)}`,
        ),
      };
    }),
};

export const eventMapComponentHandler: ComponentHandler = {
  prefix: EVENT_MAP_TOGGLE_PREFIX,
  deferMode: "update",
  run: (invocation) =>
    Effect.gen(function* () {
      const { webAppUrl } = yield* BotConfig;
      const session = yield* memberSession(invocation);

      const eventId = invocation.customId.slice(
        EVENT_MAP_TOGGLE_PREFIX.length + 1,
      );

      const selected = invocation.values[0] ?? "";
      const [, mapId] = selected.split(":");

      if (!eventId || !mapId) {
        return { content: COMMAND_TEXT.events.notFound, ephemeral: true };
      }

      const heroes = yield* session.api.listEventMaps(eventId);

      const selectedMap = heroes
        .flatMap((hero) => hero.maps)
        .find((map) => map.id === mapId);

      if (!selectedMap)
        return { content: COMMAND_TEXT.events.notFound, ephemeral: true };

      const isAssigned = selectedMap.assignedMembers.some(
        (member) => member.id === session.memberId,
      );

      if (isAssigned) {
        yield* session.api.selfUnassignEventMap(eventId, mapId);
      } else {
        yield* session.api.selfAssignEventMap(eventId, mapId);
      }

      const events = yield* readEvents(session);
      const event = events.find((candidate) => candidate.id === eventId);

      if (!event) {
        return {
          content: isAssigned
            ? COMMAND_TEXT.actions.eventMapUnassigned
            : COMMAND_TEXT.actions.eventMapAssigned,
          ephemeral: true,
        };
      }

      const updated = yield* mapsReply(session, event, webAppUrl);

      return { ...updated, updateOriginal: true };
    }),
};
