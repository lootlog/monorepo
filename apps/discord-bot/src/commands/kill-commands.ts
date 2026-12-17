import type { RpcTopKilledNpcs } from "@lootlog/rpc/api";
import {
  ApplicationCommandType,
  ApplicationIntegrationType,
  ContextMenuCommandBuilder,
  InteractionContextType,
  escapeMarkdown,
} from "discord.js";
import { npcIconUrl } from "@lootlog/domain/npc-icon";
import { Effect } from "effect";
import { BotConfig } from "#src/config/bot-config";
import {
  guildCommand,
  periodOption,
  readPeriod,
  visibilityOption,
} from "./command-builders.js";
import {
  COMMAND_TEXT,
  KILL_PERIODS,
  PERIOD_LABELS,
  npcTypeLabel,
  type KillPeriod,
} from "./command-messages.js";
import {
  memberSession,
  type CommandFailure,
  type MemberSession,
} from "./lootlog-client.js";
import {
  choice,
  lootlogEmbed,
  MAX_AUTOCOMPLETE_CHOICES,
  openInLootlog,
  npcTypeColor,
  periodButtonsRow,
  rankedLines,
  VISIBILITY_OPTION,
  type CommandInvocation,
  type CommandReply,
  type ComponentHandler,
  type SlashCommand,
  type UserContextCommand,
} from "./slash-command.js";

const RANKING_LIMIT = 15;

const SEARCH_TEXT_MAX_LENGTH = 100;

const NPC_KILLERS_LIMIT = 10;

const NPC_KILLERS_LOOKUP = 100;

const RANKED_NPC_TYPES = [
  "ELITE2",
  "HERO",
  "TITAN",
  "COLOSSUS",
  "EVENT_HERO",
] as const;

export const searchKilledNpcs = (session: MemberSession, search: string) =>
  session.api
    .getGuildTopKilledNpcs({
      limit: MAX_AUTOCOMPLETE_CHOICES,
      search: search.slice(0, SEARCH_TEXT_MAX_LENGTH),
      period: "all",
    })
    .pipe(Effect.map(({ topNpcs }) => topNpcs));

export const killedNpcChoiceName = (
  npc: (typeof RpcTopKilledNpcs.Type)["topNpcs"][number],
) => `${npc.npcName} (${npc.npcLvl} lvl, ${npcTypeLabel(npc.npcType)})`;

const RANKING_PERIOD_PREFIX = "ll:rk";

const STATS_PERIOD_PREFIX = "ll:st";

const buildRankingReply = (
  session: MemberSession,
  webAppUrl: string,
  discordId: string,
  type: (typeof RANKED_NPC_TYPES)[number],
  period: KillPeriod,
): Effect.Effect<CommandReply, CommandFailure> =>
  Effect.gen(function* () {
    const stats = yield* session.api.getGuildKillStats({
      npcTypes: [type],
      period,
    });

    const ranking = stats.memberRanking;

    const embed = lootlogEmbed(
      COMMAND_TEXT.ranking.title(npcTypeLabel(type), PERIOD_LABELS[period]),
      npcTypeColor(type),
    ).setDescription(
      ranking.length === 0
        ? COMMAND_TEXT.ranking.empty
        : rankedLines(ranking, {
            limit: RANKING_LIMIT,
            name: (entry) => escapeMarkdown(entry.member.name),
            detail: (entry) =>
              COMMAND_TEXT.ranking.kills(entry.totalParticipations),
            isOwn: (entry) => entry.member.userId === discordId,
            ownDiscordId: discordId,
            ownMissing: COMMAND_TEXT.ranking.ownMissing,
          }).join("\n"),
    );

    if (ranking.length > 0)
      embed.setFooter({
        text: COMMAND_TEXT.ranking.footer(stats.overview.guildUniqueKills),
      });

    return {
      embeds: [embed],
      components: [
        periodButtonsRow({
          prefix: RANKING_PERIOD_PREFIX,
          activePeriod: period,
          state: type,
        }),
        ...openInLootlog(webAppUrl, session.guildId, "/stats"),
      ],
    };
  });

export const rankingCommand: SlashCommand = {
  definition: guildCommand("ranking", COMMAND_TEXT.ranking.description)
    .addStringOption((option) =>
      option
        .setName("typ")
        .setDescription(COMMAND_TEXT.ranking.typeOption)
        .setRequired(true)
        .addChoices(
          RANKED_NPC_TYPES.map((type) => ({
            name: npcTypeLabel(type),
            value: type,
          })),
        ),
    )
    .addStringOption(periodOption)
    .addBooleanOption(visibilityOption)
    .toJSON(),
  run: (invocation) =>
    Effect.gen(function* () {
      const { webAppUrl } = yield* BotConfig;
      const session = yield* memberSession(invocation);
      const requested = invocation.options.string("typ");

      const type =
        RANKED_NPC_TYPES.find((ranked) => ranked === requested) ?? "ELITE2";

      const period = readPeriod(invocation.options);

      return yield* buildRankingReply(
        session,
        webAppUrl,
        invocation.discordId,
        type,
        period,
      );
    }),
};

export const rankingPeriodComponentHandler: ComponentHandler = {
  prefix: RANKING_PERIOD_PREFIX,
  deferMode: "update",
  run: (invocation) =>
    Effect.gen(function* () {
      const { webAppUrl } = yield* BotConfig;
      const session = yield* memberSession(invocation);
      const [, , rawPeriod, rawType] = invocation.customId.split(":");
      const period = KILL_PERIODS.find((p) => p === rawPeriod) ?? "all";

      const type =
        RANKED_NPC_TYPES.find((ranked) => ranked === rawType) ?? "ELITE2";

      const reply = yield* buildRankingReply(
        session,
        webAppUrl,
        invocation.discordId,
        type,
        period,
      );

      return { ...reply, updateOriginal: true };
    }),
};

const pingInPublic = (invocation: CommandInvocation, target: string) =>
  target !== invocation.discordId &&
  invocation.options.boolean(VISIBILITY_OPTION) === true
    ? { content: `<@${target}>`, pings: [target] }
    : {};

const buildStatisticsReply = (
  session: MemberSession,
  webAppUrl: string,
  target: string,
  period: KillPeriod,
  ping: {
    readonly content?: string;
    readonly pings?: ReadonlyArray<string>;
  } = {},
): Effect.Effect<CommandReply, CommandFailure> =>
  Effect.gen(function* () {
    const stats = yield* session.api.getGuildKillStats({ period });

    const position = stats.memberRanking.findIndex(
      (entry) => entry.member.userId === target,
    );

    const entry = stats.memberRanking[position];

    if (!entry) {
      return {
        ...ping,
        embeds: [
          lootlogEmbed(
            COMMAND_TEXT.statistics.emptyTitle(PERIOD_LABELS[period]),
          ).setDescription(`<@${target}>\n${COMMAND_TEXT.statistics.empty}`),
        ],
        components: [
          periodButtonsRow({
            prefix: STATS_PERIOD_PREFIX,
            activePeriod: period,
            state: target,
          }),
        ],
      };
    }

    const byType = Object.entries(entry.participationsByType)
      .filter(([, count]) => count > 0)
      .sort(([, left], [, right]) => right - left)
      .map(([type, count]) => `${npcTypeLabel(type)}: **${count}**`);

    const embed = lootlogEmbed(
      COMMAND_TEXT.statistics.title(entry.member.name, PERIOD_LABELS[period]),
    )
      .setDescription(`<@${target}>`)
      .addFields(
        {
          name: COMMAND_TEXT.statistics.total,
          value: `**${entry.totalParticipations}**`,
          inline: true,
        },
        {
          name: COMMAND_TEXT.statistics.position,
          value: COMMAND_TEXT.statistics.positionValue(
            position + 1,
            stats.memberRanking.length,
          ),
          inline: true,
        },
      );

    if (byType.length > 0)
      embed.addFields({
        name: COMMAND_TEXT.statistics.byType,
        value: byType.join("\n"),
      });

    return {
      ...ping,
      embeds: [embed],
      components: [
        periodButtonsRow({
          prefix: STATS_PERIOD_PREFIX,
          activePeriod: period,
          state: target,
        }),
        ...openInLootlog(webAppUrl, session.guildId, "/stats"),
      ],
    };
  });

export const statisticsCommand: SlashCommand = {
  definition: guildCommand("statystyki", COMMAND_TEXT.statistics.description)
    .addUserOption((option) =>
      option
        .setName("gracz")
        .setDescription(COMMAND_TEXT.statistics.playerOption),
    )
    .addStringOption(periodOption)
    .addBooleanOption(visibilityOption)
    .toJSON(),
  run: (invocation) =>
    Effect.gen(function* () {
      const { webAppUrl } = yield* BotConfig;
      const session = yield* memberSession(invocation);
      const target = invocation.options.user("gracz") ?? invocation.discordId;
      const period = readPeriod(invocation.options);

      return yield* buildStatisticsReply(
        session,
        webAppUrl,
        target,
        period,
        pingInPublic(invocation, target),
      );
    }),
};

export const statisticsPeriodComponentHandler: ComponentHandler = {
  prefix: STATS_PERIOD_PREFIX,
  deferMode: "update",
  run: (invocation) =>
    Effect.gen(function* () {
      const { webAppUrl } = yield* BotConfig;
      const session = yield* memberSession(invocation);
      const [, , rawPeriod, target] = invocation.customId.split(":");
      const period = KILL_PERIODS.find((p) => p === rawPeriod) ?? "all";

      const reply = yield* buildStatisticsReply(
        session,
        webAppUrl,
        target || invocation.discordId,
        period,
      );

      return { ...reply, updateOriginal: true };
    }),
};

export const userStatsContextCommand: UserContextCommand = {
  definition: new ContextMenuCommandBuilder()
    .setName(COMMAND_TEXT.actions.userContextStats)
    .setType(ApplicationCommandType.User)
    .setContexts(InteractionContextType.Guild)
    .setIntegrationTypes(ApplicationIntegrationType.GuildInstall)
    .toJSON(),
  run: (invocation) =>
    Effect.gen(function* () {
      const { webAppUrl } = yield* BotConfig;
      const session = yield* memberSession(invocation);

      return yield* buildStatisticsReply(
        session,
        webAppUrl,
        invocation.targetDiscordId,
        "all",
      );
    }),
};

export const npcCommand: SlashCommand = {
  definition: guildCommand("npc", COMMAND_TEXT.npc.description)
    .addStringOption((option) =>
      option
        .setName("nazwa")
        .setDescription(COMMAND_TEXT.npc.nameOption)
        .setRequired(true)
        .setAutocomplete(true),
    )
    .addStringOption(periodOption)
    .addBooleanOption(visibilityOption)
    .toJSON(),
  autocomplete: (invocation) =>
    Effect.gen(function* () {
      const session = yield* memberSession(invocation);
      const npcs = yield* searchKilledNpcs(session, invocation.focused.value);

      return npcs.map((npc) =>
        choice(killedNpcChoiceName(npc), String(npc.npcId)),
      );
    }),
  run: (invocation) =>
    Effect.gen(function* () {
      const { webAppUrl } = yield* BotConfig;
      const session = yield* memberSession(invocation);
      const npcId = invocation.options.string("nazwa") ?? "";
      const period = readPeriod(invocation.options);

      if (!/^\d+$/.test(npcId)) return { content: COMMAND_TEXT.npc.notFound };

      const { npc, killers } = yield* session.api.getNpcKillers({
        npcId: Number(npcId),
        limit: NPC_KILLERS_LOOKUP,
        period,
      });

      if (!npc) return { content: COMMAND_TEXT.npc.notFound };

      const embed = lootlogEmbed(
        COMMAND_TEXT.npc.title(npc.npcName, npc.npcLvl),
        npcTypeColor(npc.npcType),
      )
        .setDescription(
          `${npcTypeLabel(npc.npcType)} · ${PERIOD_LABELS[period]}`,
        )
        .addFields(
          {
            name: COMMAND_TEXT.npc.kills,
            value: `**${npc.uniqueGuildKills}**`,
            inline: true,
          },
          {
            name: COMMAND_TEXT.npc.participations,
            value: `**${npc.totalMemberParticipations}**`,
            inline: true,
          },
          {
            name: COMMAND_TEXT.npc.killers,
            value:
              killers.length === 0
                ? COMMAND_TEXT.npc.empty
                : rankedLines(killers, {
                    limit: NPC_KILLERS_LIMIT,
                    name: (killer) => escapeMarkdown(killer.member.name),
                    detail: (killer) =>
                      COMMAND_TEXT.ranking.kills(killer.participationCount),
                    isOwn: (killer) =>
                      killer.member.userId === invocation.discordId,
                    ownDiscordId: invocation.discordId,
                    ownMissing:
                      killers.length < NPC_KILLERS_LOOKUP
                        ? COMMAND_TEXT.npc.ownMissing
                        : undefined,
                  }).join("\n"),
          },
        );

      if (npc.npcIcon) embed.setThumbnail(npcIconUrl(npc.npcIcon));

      return {
        embeds: [embed],
        components: openInLootlog(webAppUrl, session.guildId, "/stats"),
      };
    }),
};
