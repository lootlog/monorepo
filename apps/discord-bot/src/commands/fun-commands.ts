import type {
  RpcGuildKillStats,
  RpcGuildMemberLootSummary,
} from "@lootlog/rpc/api";
import { escapeMarkdown } from "discord.js";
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
  PERIOD_LABELS,
  rarityLabel,
  type KillPeriod,
} from "./command-messages.js";
import { memberSession, type MemberSession } from "./lootlog-client.js";
import {
  discordTime,
  lootlogEmbed,
  openInLootlog,
  pingInPublic,
  rankedLines,
  type SlashCommand,
  type CommandInvocation,
  type CommandMember,
} from "./slash-command.js";

const PODIUM_LIMIT = 5;

const PARASITE_COLOR = 0xf59e0b;

const UNLUCKY_COLOR = 0x6366f1;

const DUEL_WIN_COLOR = 0xf59e0b;

const DUEL_DRAW_COLOR = 0x8b5cf6;

const NOOB_COLOR = 0xf97316;

const WARSAW_TIME_ZONE = "Europe/Warsaw";

type KillEntry = (typeof RpcGuildKillStats.Type)["memberRanking"][number];

type LootEntry = (typeof RpcGuildMemberLootSummary.Type)["members"][number];

const formatCount = (value: number) => value.toLocaleString("pl-PL");

const formatRatio = (kills: number, loots: number) => {
  const ratio = kills / loots;

  if (Number.isInteger(ratio) || ratio >= 10)
    return Math.round(ratio).toLocaleString("pl-PL");

  return ratio.toFixed(1).replace(".", ",");
};

const fnv1a = (input: string) => {
  let hash = 0x811c9dc5;

  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }

  return hash >>> 0;
};

const warsawDateParts = (now: Date) => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: WARSAW_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year = parts.find((part) => part.type === "year")?.value ?? "1970";
  const month = parts.find((part) => part.type === "month")?.value ?? "01";
  const day = parts.find((part) => part.type === "day")?.value ?? "01";

  return {
    iso: `${year}-${month}-${day}`,
    display: `${day}.${month}.${year}`,
  };
};

interface CombinedMemberStats {
  readonly userId: string;
  readonly name: string;
  readonly kills: number;
  readonly totalLoots: number;
  readonly legendaryLoots: number;
  readonly heroicLoots: number;
  readonly lastNotableLoot: LootEntry["lastNotableLoot"];
}

const combineKillAndLootStats = (
  kills: ReadonlyArray<KillEntry>,
  loots: ReadonlyArray<LootEntry>,
) => {
  const byUserId = new Map<string, CombinedMemberStats>();

  for (const entry of kills) {
    byUserId.set(entry.member.userId, {
      userId: entry.member.userId,
      name: entry.member.name,
      kills: entry.totalParticipations,
      totalLoots: 0,
      legendaryLoots: 0,
      heroicLoots: 0,
      lastNotableLoot: null,
    });
  }

  for (const entry of loots) {
    const existing = byUserId.get(entry.userId);

    byUserId.set(entry.userId, {
      userId: entry.userId,
      name: existing?.name ?? entry.name,
      kills: existing?.kills ?? 0,
      totalLoots: entry.totalLoots,
      legendaryLoots: entry.legendaryLoots,
      heroicLoots: entry.heroicLoots,
      lastNotableLoot: entry.lastNotableLoot,
    });
  }

  return byUserId;
};

const memberStats = (session: MemberSession, period: KillPeriod) =>
  Effect.gen(function* () {
    const [killStats, lootSummary] = yield* Effect.all(
      [
        session.api.getGuildKillStats({ period }),
        session.api.getGuildMemberLootSummary({ period }),
      ],
      { concurrency: "unbounded" },
    );

    return combineKillAndLootStats(
      killStats.memberRanking,
      lootSummary.members,
    );
  });

const currentRankingMembers = (
  invocation: CommandInvocation,
  session: MemberSession,
  period: KillPeriod,
) =>
  Effect.gen(function* () {
    const stats = yield* memberStats(session, period);
    const candidates = [...stats.values()].filter((member) => member.kills > 0);

    const present = yield* invocation.fetchMembers(
      candidates.map((member) => member.userId),
    );

    return candidates.filter((member) => present.has(member.userId));
  });

export const parasiteCommand: SlashCommand = {
  definition: guildCommand("pasozyt", COMMAND_TEXT.parasite.description)
    .addStringOption(periodOption)
    .addBooleanOption(visibilityOption)
    .toJSON(),
  run: (invocation) =>
    Effect.gen(function* () {
      const { webAppUrl } = yield* BotConfig;
      const session = yield* memberSession(invocation);
      const period = readPeriod(invocation.options);

      const combined = yield* currentRankingMembers(
        invocation,
        session,
        period,
      );

      const legendaryQualified = combined
        .filter((member) => member.legendaryLoots > 0)
        .sort(
          (left, right) =>
            left.kills / left.legendaryLoots -
              right.kills / right.legendaryLoots ||
            right.legendaryLoots - left.legendaryLoots ||
            left.kills - right.kills ||
            left.name.localeCompare(right.name),
        );

      const heroicQualified =
        legendaryQualified.length > 0
          ? []
          : combined
              .filter((member) => member.heroicLoots > 0)
              .sort(
                (left, right) =>
                  left.kills / left.heroicLoots -
                    right.kills / right.heroicLoots ||
                  right.heroicLoots - left.heroicLoots ||
                  left.kills - right.kills ||
                  left.name.localeCompare(right.name),
              );

      const isLegendaryMode = legendaryQualified.length > 0;
      const ranked = isLegendaryMode ? legendaryQualified : heroicQualified;

      const embed = lootlogEmbed(
        COMMAND_TEXT.parasite.title(PERIOD_LABELS[period]),
        PARASITE_COLOR,
      );

      if (ranked.length === 0) {
        embed.setDescription(COMMAND_TEXT.parasite.empty);
      } else {
        const subtitle = isLegendaryMode
          ? COMMAND_TEXT.parasite.subtitleLegendary
          : COMMAND_TEXT.parasite.subtitleHeroicFallback;

        const lines = rankedLines(ranked, {
          limit: PODIUM_LIMIT,
          name: (entry) => escapeMarkdown(entry.name),
          detail: (entry) =>
            isLegendaryMode
              ? COMMAND_TEXT.parasite.legendaryDetail(
                  entry.legendaryLoots,
                  formatRatio(entry.kills, entry.legendaryLoots),
                  formatCount(entry.kills),
                )
              : COMMAND_TEXT.parasite.heroicDetail(
                  entry.heroicLoots,
                  formatRatio(entry.kills, entry.heroicLoots),
                  formatCount(entry.kills),
                ),
          isOwn: (entry) => entry.userId === invocation.discordId,
          ownDiscordId: invocation.discordId,
          ownMissing: COMMAND_TEXT.parasite.ownMissing,
        });

        embed
          .setDescription([`_${subtitle}_`, "", ...lines].join("\n"))
          .setFooter({
            text: COMMAND_TEXT.rankingSize(ranked.length),
          });
      }

      return {
        embeds: [embed],
        components: openInLootlog(webAppUrl, session.guildId, "/stats"),
      };
    }),
};

export const unluckyCommand: SlashCommand = {
  definition: guildCommand("pechowiec", COMMAND_TEXT.unlucky.description)
    .addStringOption(periodOption)
    .addBooleanOption(visibilityOption)
    .toJSON(),
  run: (invocation) =>
    Effect.gen(function* () {
      const { webAppUrl } = yield* BotConfig;
      const session = yield* memberSession(invocation);
      const period = readPeriod(invocation.options);

      const combined = yield* currentRankingMembers(
        invocation,
        session,
        period,
      );

      const dryMembers = combined
        .filter((member) => member.legendaryLoots === 0)
        .sort(
          (left, right) =>
            right.kills - left.kills ||
            left.heroicLoots - right.heroicLoots ||
            left.name.localeCompare(right.name),
        );

      const embed = lootlogEmbed(
        COMMAND_TEXT.unlucky.title(PERIOD_LABELS[period]),
        UNLUCKY_COLOR,
      );

      if (combined.length === 0) {
        embed.setDescription(COMMAND_TEXT.unlucky.emptyNoKills);
      } else if (dryMembers.length === 0) {
        embed.setDescription(COMMAND_TEXT.unlucky.emptyAllLucky);
      } else {
        const lines = rankedLines(dryMembers, {
          limit: PODIUM_LIMIT,
          name: (entry) => escapeMarkdown(entry.name),
          detail: (entry) =>
            COMMAND_TEXT.unlucky.detail(
              formatCount(entry.kills),
              entry.heroicLoots,
            ),
          isOwn: (entry) => entry.userId === invocation.discordId,
          ownDiscordId: invocation.discordId,
          ownMissing: COMMAND_TEXT.unlucky.ownMissing,
        });

        embed
          .setDescription(
            [`_${COMMAND_TEXT.unlucky.subtitle}_`, "", ...lines].join("\n"),
          )
          .setFooter({
            text: COMMAND_TEXT.rankingSize(dryMembers.length),
          });
      }

      return {
        embeds: [embed],
        components: openInLootlog(webAppUrl, session.guildId, "/stats"),
      };
    }),
};

interface DuelCategory {
  readonly label: string;
  readonly leftValue: string;
  readonly rightValue: string;
  readonly winner: "left" | "right" | "draw";
}

const compareHigher = (left: number, right: number): DuelCategory["winner"] =>
  left > right ? "left" : right > left ? "right" : "draw";

const compareLuck = (
  left: CombinedMemberStats,
  right: CombinedMemberStats,
): DuelCategory => {
  if (left.legendaryLoots === 0 && right.legendaryLoots === 0) {
    return {
      label: COMMAND_TEXT.duel.lootsCategory,
      leftValue: formatCount(left.totalLoots),
      rightValue: formatCount(right.totalLoots),
      winner: compareHigher(left.totalLoots, right.totalLoots),
    };
  }

  const leftRatio =
    left.legendaryLoots > 0 ? left.kills / left.legendaryLoots : Infinity;

  const rightRatio =
    right.legendaryLoots > 0 ? right.kills / right.legendaryLoots : Infinity;

  return {
    label: COMMAND_TEXT.duel.luckCategory,
    leftValue:
      left.legendaryLoots > 0
        ? formatRatio(left.kills, left.legendaryLoots)
        : "—",
    rightValue:
      right.legendaryLoots > 0
        ? formatRatio(right.kills, right.legendaryLoots)
        : "—",
    winner:
      leftRatio < rightRatio
        ? "left"
        : rightRatio < leftRatio
          ? "right"
          : "draw",
  };
};

const duelPlayerField = (
  member: CombinedMemberStats,
  side: "left" | "right",
  categories: readonly DuelCategory[],
  winner: CombinedMemberStats | null,
) => {
  const lines = categories.map((category) => {
    const value = side === "left" ? category.leftValue : category.rightValue;

    return `${category.label} · ${category.winner === side ? `**${value}**` : value}`;
  });

  const loot = member.lastNotableLoot;

  if (loot) {
    const rarity = rarityLabel(loot.rarity);

    lines.push(
      "",
      COMMAND_TEXT.duel.lastNotableField,
      escapeMarkdown(loot.itemName),
      [rarity, discordTime(loot.createdAt)].filter(Boolean).join(" · "),
    );
  }

  return {
    name: winner === member ? `🏆 ${member.name}` : member.name,
    value: lines.join("\n"),
    inline: true,
  };
};

const memberLogin = (member: CommandMember) =>
  `@${escapeMarkdown(member.username)}`;

const duelStats = (
  stats: ReadonlyMap<string, CombinedMemberStats>,
  userId: string,
  member: CommandMember,
): CombinedMemberStats => ({
  userId,
  kills: 0,
  totalLoots: 0,
  legendaryLoots: 0,
  heroicLoots: 0,
  lastNotableLoot: null,
  ...stats.get(userId),
  name: member.displayName,
});

export const duelCommand: SlashCommand = {
  definition: guildCommand("pojedynek", COMMAND_TEXT.duel.description)
    .addUserOption((option) =>
      option
        .setName("gracz")
        .setDescription(COMMAND_TEXT.duel.playerOption)
        .setRequired(true),
    )
    .addUserOption((option) =>
      option.setName("rywal").setDescription(COMMAND_TEXT.duel.opponentOption),
    )
    .addStringOption(periodOption)
    .addBooleanOption(visibilityOption)
    .toJSON(),
  run: (invocation) =>
    Effect.gen(function* () {
      const { webAppUrl } = yield* BotConfig;
      const session = yield* memberSession(invocation);
      const first = invocation.options.user("gracz") ?? invocation.discordId;
      const second = invocation.options.user("rywal");
      const leftId = second ? first : invocation.discordId;
      const rightId = second ?? first;

      if (leftId === rightId) {
        return { content: COMMAND_TEXT.duel.selfError };
      }

      const period = readPeriod(invocation.options);

      const present = yield* invocation.fetchMembers([leftId, rightId]);

      const leftMember = present.get(leftId);
      const rightMember = present.get(rightId);

      if (!leftMember || !rightMember) {
        return { content: COMMAND_TEXT.duel.missingMember };
      }

      const byUserId = yield* memberStats(session, period);

      const left = duelStats(byUserId, leftId, leftMember);
      const right = duelStats(byUserId, rightId, rightMember);

      const title = COMMAND_TEXT.duel.title(PERIOD_LABELS[period]);

      if (
        left.kills === 0 &&
        left.totalLoots === 0 &&
        right.kills === 0 &&
        right.totalLoots === 0
      ) {
        return {
          ...pingInPublic(invocation, leftId, rightId),
          embeds: [
            lootlogEmbed(title, DUEL_DRAW_COLOR).setDescription(
              `${memberLogin(leftMember)} vs ${memberLogin(rightMember)}\n${COMMAND_TEXT.duel.emptyBoth}`,
            ),
          ],
          components: openInLootlog(webAppUrl, session.guildId, "/stats"),
        };
      }

      const categories: ReadonlyArray<DuelCategory> = [
        {
          label: COMMAND_TEXT.duel.killsCategory,
          leftValue: formatCount(left.kills),
          rightValue: formatCount(right.kills),
          winner: compareHigher(left.kills, right.kills),
        },
        {
          label: COMMAND_TEXT.duel.legendsCategory,
          leftValue: formatCount(left.legendaryLoots),
          rightValue: formatCount(right.legendaryLoots),
          winner: compareHigher(left.legendaryLoots, right.legendaryLoots),
        },
        {
          label: COMMAND_TEXT.duel.heroicsCategory,
          leftValue: formatCount(left.heroicLoots),
          rightValue: formatCount(right.heroicLoots),
          winner: compareHigher(left.heroicLoots, right.heroicLoots),
        },
        compareLuck(left, right),
      ];

      const leftScore = categories.filter((c) => c.winner === "left").length;
      const rightScore = categories.filter((c) => c.winner === "right").length;

      const winner =
        leftScore > rightScore ? left : rightScore > leftScore ? right : null;

      const score = COMMAND_TEXT.duel.score(leftScore, rightScore);

      const embed = lootlogEmbed(
        title,
        winner ? DUEL_WIN_COLOR : DUEL_DRAW_COLOR,
      )
        .setDescription(
          `${memberLogin(leftMember)}  **${score}**  ${memberLogin(rightMember)}`,
        )
        .addFields(
          duelPlayerField(left, "left", categories, winner),
          duelPlayerField(right, "right", categories, winner),
        );

      return {
        ...pingInPublic(invocation, leftId, rightId),
        embeds: [embed],
        components: openInLootlog(webAppUrl, session.guildId, "/stats"),
      };
    }),
};

export const noobOfTheDayCommand: SlashCommand = {
  definition: guildCommand("noob-dnia", COMMAND_TEXT.noobOfTheDay.description)
    .addBooleanOption(visibilityOption)
    .toJSON(),
  run: (invocation) =>
    Effect.gen(function* () {
      const session = yield* memberSession(invocation);
      const members = yield* session.api.listGuildMembersSummary;
      const today = warsawDateParts(new Date());

      const present = yield* invocation.fetchMembers(
        members.map((member) => member.userId),
      );

      const sorted = [...present].sort(([left], [right]) =>
        left.localeCompare(right),
      );

      const winner = sorted.length
        ? sorted[
            fnv1a(`noob-dnia:${session.guildId}:${today.iso}`) % sorted.length
          ]
        : undefined;

      if (!winner) {
        return {
          embeds: [
            lootlogEmbed(
              COMMAND_TEXT.noobOfTheDay.title(today.display),
              NOOB_COLOR,
            ).setDescription(COMMAND_TEXT.noobOfTheDay.empty),
          ],
        };
      }

      const [winnerId, member] = winner;
      const login = memberLogin(member);

      const label =
        member.displayName === member.username
          ? login
          : `**${escapeMarkdown(member.displayName)}** · ${login}`;

      const embed = lootlogEmbed(
        COMMAND_TEXT.noobOfTheDay.title(today.display),
        NOOB_COLOR,
      )
        .setDescription(label)
        .setThumbnail(member.avatarUrl)
        .setFooter({ text: COMMAND_TEXT.noobOfTheDay.footer });

      return {
        ...pingInPublic(invocation, winnerId),
        embeds: [embed],
      };
    }),
};
