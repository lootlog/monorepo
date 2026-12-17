import { and, desc, eq, gte, isNull, sql } from "drizzle-orm";
import { Effect } from "effect";
import type { ApiDatabaseValue } from "#src/database/drizzle/database";
import { guildKillDayTable } from "#src/database/drizzle/kill-statistics.schema";
import { organizationLootRecordTable } from "#src/database/drizzle/loot.schema";

const escapeDiscordMarkdown = (value: string) =>
  value.replaceAll(/([*_~`|\\])/g, "\\$1");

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
    const days = isWeekly ? 7 : 1;
    const periodLabel = isWeekly ? "Ostatnie 7 dni" : "Ostatnie 24 godziny";
    const sinceDate = new Date(Date.now() - days * 86_400_000);
    const sinceDay = sinceDate.toISOString().slice(0, 10);

    const killConditions = [
      eq(guildKillDayTable.guildId, options.guildId),
      gte(guildKillDayTable.day, sinceDay),
    ];

    if (options.world) {
      killConditions.push(eq(guildKillDayTable.world, options.world));
    }

    const lootConditions = [
      eq(organizationLootRecordTable.guildId, options.guildId),
      isNull(organizationLootRecordTable.archivedAt),
      gte(organizationLootRecordTable.lootCreatedAt, sinceDate),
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
              sql<number>`coalesce(sum(${guildKillDayTable.kills}), 0)`.mapWith(
                Number,
              ),
          })
          .from(guildKillDayTable)
          .where(and(...killConditions)),
        database
          .select({
            npcName: guildKillDayTable.npcName,
            kills: sql<number>`sum(${guildKillDayTable.kills})`.mapWith(Number),
          })
          .from(guildKillDayTable)
          .where(and(...killConditions))
          .groupBy(guildKillDayTable.npcName)
          .orderBy(desc(sql`sum(${guildKillDayTable.kills})`))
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
