import { and, desc, eq, gte, isNull, lt, sql } from "drizzle-orm";
import {
  getKillStatsBucketStart,
  getStatsPeriodStart,
} from "#src/kills/kill-stats-period";
import { DateTime, Effect } from "effect";
import type { ApiDatabaseValue } from "#src/database/drizzle/database";
import { guildKillBucketTable } from "#src/database/drizzle/kill-statistics.schema";
import { organizationLootRecordTable } from "#src/database/drizzle/loot.schema";

import { escapeDiscordMarkdown } from "./notification-messages.js";

export const buildGuildPeriodicDigest = (
  database: ApiDatabaseValue,
  options: {
    readonly guildId: string;
    readonly world: string | null;
    readonly intervalType: string | null;
    readonly ruleName: string | null;
    readonly contentTemplate: string | null;
  },
) =>
  Effect.gen(function* () {
    const isWeekly = options.intervalType === "WEEKLY";

    const periodLabel = isWeekly
      ? "Ostatnie 168 pełnych godzin"
      : "Ostatnie 24 pełne godziny";

    const until = getKillStatsBucketStart(yield* DateTime.nowAsDate);
    const sinceDate = getStatsPeriodStart(isWeekly ? "7d" : "24h", until);

    const killConditions = [
      eq(guildKillBucketTable.guildId, options.guildId),
      gte(guildKillBucketTable.periodStart, sinceDate),
      lt(guildKillBucketTable.periodStart, until),
    ];

    if (options.world) {
      killConditions.push(eq(guildKillBucketTable.world, options.world));
    }

    const lootConditions = [
      eq(organizationLootRecordTable.guildId, options.guildId),
      isNull(organizationLootRecordTable.archivedAt),
      gte(organizationLootRecordTable.lootCreatedAt, sinceDate),
      lt(organizationLootRecordTable.lootCreatedAt, until),
    ];

    if (options.world) {
      lootConditions.push(
        eq(organizationLootRecordTable.lootWorld, options.world),
      );
    }

    const [killTotals, topNpcs, lootTotals] = yield* Effect.all(
      [
        database
          .select({
            totalKills:
              sql<number>`coalesce(sum(${guildKillBucketTable.kills}), 0)`.mapWith(
                Number,
              ),
          })
          .from(guildKillBucketTable)
          .where(and(...killConditions)),
        database
          .select({
            npcName: guildKillBucketTable.npcName,
            kills: sql<number>`sum(${guildKillBucketTable.kills})`.mapWith(
              Number,
            ),
          })
          .from(guildKillBucketTable)
          .where(and(...killConditions))
          .groupBy(guildKillBucketTable.npcName)
          .orderBy(desc(sql`sum(${guildKillBucketTable.kills})`))
          .limit(5),
        database
          .select({
            totalLoots: sql<number>`count(*)`.mapWith(Number),
          })
          .from(organizationLootRecordTable)
          .where(and(...lootConditions)),
      ],
      { concurrency: "unbounded" },
    );

    const totalKills = killTotals[0]?.totalKills ?? 0;
    const totalLoots = lootTotals[0]?.totalLoots ?? 0;

    const topNpcsText =
      topNpcs.length > 0
        ? topNpcs
            .map(
              (npc, index) =>
                `${index + 1}. **${escapeDiscordMarkdown(npc.npcName)}** — ${npc.kills}`,
            )
            .join("\n")
        : "_Brak bić w tym okresie._";

    const title = options.ruleName?.trim() || `Podsumowanie (${periodLabel})`;

    if (options.contentTemplate) {
      const rendered = options.contentTemplate
        .replaceAll("{{ruleName}}", title)
        .replaceAll("{{periodLabel}}", periodLabel)
        .replaceAll("{{totalKills}}", String(totalKills))
        .replaceAll("{{totalLoots}}", String(totalLoots))
        .replaceAll("{{topNpcs}}", topNpcsText);

      return { title, content: rendered };
    }

    const worldSuffix = options.world
      ? ` · Świat: **${escapeDiscordMarkdown(options.world)}**`
      : "";

    const content = [
      `## ${escapeDiscordMarkdown(title)}`,
      `Okres: **${periodLabel}**${worldSuffix}`,
      "",
      `⚔️ Bicia organizacji: **${totalKills}**`,
      `💰 Zapisane łupy: **${totalLoots}**`,
      "",
      "**Najczęściej bite potwory:**",
      topNpcsText,
    ].join("\n");

    return { title, content };
  });
