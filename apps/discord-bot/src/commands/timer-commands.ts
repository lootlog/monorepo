import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  escapeMarkdown,
  type MessageActionRowComponentBuilder,
} from "discord.js";
import { npcIconUrl } from "@lootlog/domain/npc-icon";
import { getTimerSortTimeLeft, getTimerTimeLeft } from "@lootlog/domain/timers";
import type { RpcGuildTimer } from "@lootlog/rpc/api";
import { Clock, Effect } from "effect";
import { BotConfig } from "#src/config/bot-config";
import { guildCommand, visibilityOption } from "./command-builders.js";
import { COMMAND_TEXT, npcTypeLabel } from "./command-messages.js";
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
  npcTypeColor,
  openInLootlog,
  paginationRow,
  type CommandReply,
  type ComponentHandler,
  type SlashCommand,
} from "./slash-command.js";

const TIMERS_PER_PAGE = 15;

const TIMERS_PAGE_PREFIX = "ll:tm";

const TIMER_ACTION_PREFIX = "ll:ta";

const TIMER_NPC_TYPES = [
  "ELITE2",
  "HERO",
  "TITAN",
  "COLOSSUS",
  "EVENT_HERO",
  "ELITE3",
  "ELITE",
  "HERO_TRACKER",
] as const;

type Timer = typeof RpcGuildTimer.Type;

const readCurrentTimers = (session: MemberSession, world?: string) =>
  Effect.gen(function* () {
    const timers = yield* session.api.listGuildTimers(world);

    const now = yield* Clock.currentTimeMillis;

    return timers
      .filter(
        (timer) =>
          !timer.deletedAt && new Date(timer.maxSpawnTime).getTime() > now,
      )
      .sort(
        (left, right) =>
          getTimerSortTimeLeft(getTimerTimeLeft(left, now)) -
          getTimerSortTimeLeft(getTimerTimeLeft(right, now)),
      );
  });

const openEntranceClosesAt = (timer: Timer, now: number) =>
  timer.entranceClosesAt && new Date(timer.entranceClosesAt).getTime() > now
    ? timer.entranceClosesAt
    : null;

const spawnWindow = (timer: Timer, now: number) => {
  const entranceClosesAt = openEntranceClosesAt(timer, now);

  if (entranceClosesAt) {
    return COMMAND_TEXT.timers.entranceOpen(discordTime(entranceClosesAt));
  }

  return new Date(timer.minSpawnTime).getTime() <= now
    ? COMMAND_TEXT.timers.windowOpen(discordTime(timer.maxSpawnTime))
    : COMMAND_TEXT.timers.window(
        discordTime(timer.minSpawnTime),
        discordTime(timer.maxSpawnTime, "t"),
      );
};

const timerName = (timer: Timer) =>
  `${escapeMarkdown(timer.npc.name)} (${timer.npc.lvl})`;

const timerChoiceValue = (timer: Timer) => `${timer.world}|${timer.timerKey}`;

const buildTimersPageReply = (
  session: MemberSession,
  webAppUrl: string,
  options: {
    readonly type: string | null;
    readonly world?: string | undefined;
    readonly page: number;
  },
): Effect.Effect<CommandReply, CommandFailure> =>
  Effect.gen(function* () {
    const now = yield* Clock.currentTimeMillis;

    const timers = (yield* readCurrentTimers(session, options.world)).filter(
      (timer) => options.type === null || timer.npc.type === options.type,
    );

    const totalPages = Math.max(1, Math.ceil(timers.length / TIMERS_PER_PAGE));
    const page = Math.min(Math.max(0, options.page), totalPages - 1);

    const shown = timers.slice(
      page * TIMERS_PER_PAGE,
      (page + 1) * TIMERS_PER_PAGE,
    );

    const lines = shown.map(
      (timer) =>
        `**${timerName(timer)}** · ${escapeMarkdown(timer.world)} — ${spawnWindow(timer, now)}`,
    );

    const title = [
      COMMAND_TEXT.timers.title,
      options.type === null ? null : npcTypeLabel(options.type),
      options.world,
    ]
      .filter(Boolean)
      .join(" · ");

    const state = `${options.type ?? ""}|${options.world ?? ""}`;

    return {
      embeds: [
        lootlogEmbed(
          title,
          options.type === null ? undefined : npcTypeColor(options.type),
        ).setDescription(
          lines.length === 0 ? COMMAND_TEXT.timers.empty : lines.join("\n"),
        ),
      ],
      components: [
        paginationRow({
          prefix: TIMERS_PAGE_PREFIX,
          page,
          totalPages,
          state,
        }),
        ...openInLootlog(webAppUrl, session.guildId, "/timers"),
      ],
    };
  });

export const timersCommand: SlashCommand = {
  definition: guildCommand("timery", COMMAND_TEXT.timers.description)
    .addStringOption((option) =>
      option
        .setName("typ")
        .setDescription(COMMAND_TEXT.timers.typeOption)
        .addChoices(
          TIMER_NPC_TYPES.map((type) => ({
            name: npcTypeLabel(type),
            value: type,
          })),
        ),
    )
    .addStringOption((option) =>
      option
        .setName("swiat")
        .setDescription(COMMAND_TEXT.worldOption)
        .setAutocomplete(true),
    )
    .addBooleanOption(visibilityOption)
    .toJSON(),
  autocomplete: (invocation) =>
    Effect.gen(function* () {
      const session = yield* memberSession(invocation);
      const timers = yield* readCurrentTimers(session);
      const query = invocation.focused.value.toLowerCase();

      return [...new Set(timers.map((timer) => timer.world))]
        .filter((world) => world.toLowerCase().includes(query))
        .slice(0, MAX_AUTOCOMPLETE_CHOICES)
        .map((world) => choice(world, world));
    }),
  run: (invocation) =>
    Effect.gen(function* () {
      const { webAppUrl } = yield* BotConfig;
      const session = yield* memberSession(invocation);
      const type = invocation.options.string("typ");
      const world = invocation.options.string("swiat") ?? undefined;

      return yield* buildTimersPageReply(session, webAppUrl, {
        type,
        world,
        page: 0,
      });
    }),
};

export const timersPageComponentHandler: ComponentHandler = {
  prefix: TIMERS_PAGE_PREFIX,
  deferMode: "update",
  run: (invocation) =>
    Effect.gen(function* () {
      const { webAppUrl } = yield* BotConfig;
      const session = yield* memberSession(invocation);
      const [, , rawPage, rawState] = invocation.customId.split(":");
      const [rawType, rawWorld] = (rawState ?? "").split("|");
      const page = Number(rawPage) || 0;

      const reply = yield* buildTimersPageReply(session, webAppUrl, {
        type: rawType ? rawType : null,
        world: rawWorld ? rawWorld : undefined,
        page,
      });

      return { ...reply, updateOriginal: true };
    }),
};

export const timerCommand: SlashCommand = {
  definition: guildCommand("timer", COMMAND_TEXT.timer.description)
    .addStringOption((option) =>
      option
        .setName("npc")
        .setDescription(COMMAND_TEXT.timer.npcOption)
        .setRequired(true)
        .setAutocomplete(true),
    )
    .addBooleanOption(visibilityOption)
    .toJSON(),
  autocomplete: (invocation) =>
    Effect.gen(function* () {
      const session = yield* memberSession(invocation);
      const timers = yield* readCurrentTimers(session);
      const query = invocation.focused.value.toLowerCase();

      return timers
        .filter((timer) => timer.npc.name.toLowerCase().includes(query))
        .slice(0, MAX_AUTOCOMPLETE_CHOICES)
        .map((timer) =>
          choice(
            `${timer.npc.name} (${timer.npc.lvl}) · ${timer.world}`,
            timerChoiceValue(timer),
          ),
        );
    }),
  run: (invocation) =>
    Effect.gen(function* () {
      const { webAppUrl } = yield* BotConfig;
      const session = yield* memberSession(invocation);
      const selected = invocation.options.string("npc") ?? "";
      const [world] = selected.split("|");
      const now = yield* Clock.currentTimeMillis;

      const timer = (yield* readCurrentTimers(session, world)).find(
        (candidate) => timerChoiceValue(candidate) === selected,
      );

      if (!timer) return { content: COMMAND_TEXT.timer.notFound };

      const embed = lootlogEmbed(
        `⏳ ${timerName(timer)}`,
        npcTypeColor(timer.npc.type),
      )
        .setDescription(npcTypeLabel(timer.npc.type))
        .addFields(
          {
            name: COMMAND_TEXT.timer.window,
            value: `${spawnWindow(timer, now)}\n${discordTime(timer.minSpawnTime, "f")} – ${discordTime(timer.maxSpawnTime, "t")}`,
          },
          {
            name: COMMAND_TEXT.timer.world,
            value: escapeMarkdown(timer.world),
            inline: true,
          },
          {
            name: COMMAND_TEXT.timer.location,
            value: escapeMarkdown(timer.npc.location),
            inline: true,
          },
        );

      if (timer.member)
        embed.addFields({
          name: COMMAND_TEXT.timer.reportedBy,
          value: escapeMarkdown(timer.member.name),
          inline: true,
        });

      if (timer.npc.icon) embed.setThumbnail(npcIconUrl(timer.npc.icon));

      if (timer.wasReset) embed.setFooter({ text: COMMAND_TEXT.timer.reset });

      const actionTarget = `${timer.world}|${timer.timerKey}`;
      const resetCustomId = `${TIMER_ACTION_PREFIX}:rst:${actionTarget}`;
      const deleteCustomId = `${TIMER_ACTION_PREFIX}:del:${actionTarget}`;

      const canAttachActions =
        resetCustomId.length <= 100 && deleteCustomId.length <= 100;

      const components: ActionRowBuilder<MessageActionRowComponentBuilder>[] =
        [];

      if (canAttachActions) {
        components.push(
          new ActionRowBuilder<MessageActionRowComponentBuilder>().addComponents(
            new ButtonBuilder()
              .setCustomId(resetCustomId)
              .setLabel(COMMAND_TEXT.actions.resetTimer)
              .setStyle(ButtonStyle.Secondary),
            new ButtonBuilder()
              .setCustomId(deleteCustomId)
              .setLabel(COMMAND_TEXT.actions.deleteTimer)
              .setStyle(ButtonStyle.Danger),
          ),
        );
      }

      components.push(...openInLootlog(webAppUrl, session.guildId, "/timers"));

      return {
        embeds: [embed],
        components,
      };
    }),
};

export const timerActionComponentHandler: ComponentHandler = {
  prefix: TIMER_ACTION_PREFIX,
  deferMode: "ephemeral",
  run: (invocation) =>
    Effect.gen(function* () {
      const session = yield* memberSession(invocation);
      const [, , action, ...rest] = invocation.customId.split(":");
      const target = rest.join(":");
      const sep = target.indexOf("|");
      const world = sep > 0 ? target.slice(0, sep) : "";
      const timerKey = sep > 0 ? target.slice(sep + 1) : "";

      if (!world || !timerKey) {
        return { content: COMMAND_TEXT.timer.notFound, ephemeral: true };
      }

      if (action === "rst") {
        const updated = yield* session.api.resetGuildTimer(timerKey, world);

        return {
          content: COMMAND_TEXT.actions.timerResetDone(
            escapeMarkdown(updated.npc.name),
          ),
          ephemeral: true,
        };
      }

      if (action === "del") {
        const current = (yield* readCurrentTimers(session, world)).find(
          (candidate) => candidate.timerKey === timerKey,
        );

        const npcName = current ? escapeMarkdown(current.npc.name) : timerKey;
        const confirmId = `${TIMER_ACTION_PREFIX}:delc:${world}|${timerKey}`;

        if (confirmId.length > 100) {
          return { content: COMMAND_TEXT.timer.notFound, ephemeral: true };
        }

        return {
          content: `⚠️ Czy na pewno chcesz usunąć timer **${npcName}** (${escapeMarkdown(world)})?`,
          components: [
            new ActionRowBuilder<MessageActionRowComponentBuilder>().addComponents(
              new ButtonBuilder()
                .setCustomId(confirmId)
                .setLabel("Potwierdź usunięcie")
                .setStyle(ButtonStyle.Danger),
            ),
          ],
          ephemeral: true,
        };
      }

      if (action === "delc") {
        const current = (yield* readCurrentTimers(session, world)).find(
          (candidate) => candidate.timerKey === timerKey,
        );

        const npcName = current ? escapeMarkdown(current.npc.name) : timerKey;

        yield* session.api.deleteGuildTimer(timerKey, world);

        return {
          content: COMMAND_TEXT.actions.timerDeletedDone(npcName),
          ephemeral: true,
        };
      }

      return { content: COMMAND_TEXT.timer.notFound, ephemeral: true };
    }),
};
