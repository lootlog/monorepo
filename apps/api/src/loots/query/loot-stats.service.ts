import { withAdapterSpan } from "@lootlog/instrumentation/operation";
import {
  getEffectiveCapabilities,
  type AccessPolicy,
} from "@lootlog/domain/access-policy";
import type { RedisService } from "#src/redis/redis.service";
import { getOrSetStaleJson } from "#src/redis/stale-json-cache";
import {
  LootStatsBody,
  LootStatsResponse as LootStatsResponseSchema,
} from "#src/contracts/loots/schemas";
import type { NpcTypeEnum as NpcType } from "@lootlog/schema/npc-type";
import { DEFAULT_PERIOD, type Period } from "@lootlog/schema/http-scalars";
import type { ItemRarityEnum as ItemRarity } from "@lootlog/schema/item-rarity";
import type { Capability } from "@lootlog/schema/permissions";
import { organizationLootRecordTable } from "#src/database/drizzle/loot.schema";
import type { roleTable } from "#src/database/drizzle/organization.schema";
import { sum } from "es-toolkit";
import { Effect, Schema } from "effect";
import { createLootAccessFingerprint } from "@lootlog/domain/loot-visibility";
import {
  buildLootNpcVisibilityCondition,
  toLootVisibilityRoles,
} from "#src/loots/loot-visibility";
import type {
  LootStatsResponse,
  LootStatsOverview,
  RarityStats,
  TimelinePoint,
  TopNpc,
  TopContributor,
} from "#src/loots/query/loot-stats";
import {
  buildLootStatsQueries,
  runLootStatsQuery,
} from "#src/loots/query/loot-stats-query";
import { buildMemberLootSummaryQueries } from "#src/loots/query/member-loot-summary-query";
import { currentStatsPeriodStart } from "#src/kills/kill-stats-period";

type Role = typeof roleTable.$inferSelect;

const FRESH_SECONDS = 3 * 3_600;

const RETAIN_SECONDS = 24 * 3_600;

export class LootStatsService {
  constructor(
    private readonly database: Parameters<typeof buildLootStatsQueries>[0],
    private readonly redis: Pick<
      RedisService,
      "getOrSetJson" | "setNX" | "setJson"
    >,
  ) {}

  getLootStatsEffect(
    guildId: string,
    accessPolicy: AccessPolicy,
    roles: Role[],
    period: Period = DEFAULT_PERIOD,
    world?: string,
    npcTypes?: ReadonlyArray<NpcType>,
    excludeColossus?: boolean,
  ) {
    const permissions = getEffectiveCapabilities(accessPolicy);

    const cacheKey = this.buildCacheKey(
      guildId,
      permissions,
      roles,
      period,
      world,
      npcTypes,
      excludeColossus,
    );

    const visibility = buildLootNpcVisibilityCondition(
      organizationLootRecordTable.npcVisibility,
      permissions,
      roles,
    );

    const load = Effect.gen(
      function* (this: LootStatsService) {
        const queries = buildLootStatsQueries(this.database, {
          guildId,
          dateFrom: (yield* currentStatsPeriodStart(period)) ?? null,
          world,
          npcTypes: npcTypes?.length ? [...npcTypes] : undefined,
          excludeColossus,
          visibility,
          truncUnit: this.getTimelineTruncUnit(period),
        });

        const [
          overview,
          { byRarity, timeline },
          topNpcs,
          topContributors,
          topItems,
        ] = yield* Effect.all(
          [
            readLootStatsOverview(queries.overview),
            readLootStatsRarityTimeline(queries.timeline),
            readLootStatsTopNpcs(queries.topNpcs),
            this.getTopContributors(queries.topContributors),
            readLootStatsTopItems(queries.topItems),
          ] as const,
          { concurrency: "unbounded" },
        );

        return {
          overview,
          byRarity,
          timeline,
          topNpcs,
          topContributors,
          topItems,
        } satisfies LootStatsResponse;
      }.bind(this),
    );

    return getOrSetStaleJson(this.redis, {
      key: cacheKey,
      schema: LootStatsBody,
      freshSeconds: FRESH_SECONDS,
      retainSeconds: RETAIN_SECONDS,
      factory: load,
      onError: (error) =>
        Effect.logWarning("Loot statistics cache unavailable", error).pipe(
          Effect.annotateLogs({ context: "LootStatsService" }),
        ),
    }).pipe(
      Effect.map(({ value, computedAt }) => ({ ...value, computedAt })),
      withAdapterSpan("LootsController_getLootStats", "loot-stats"),
    );
  }

  getMemberLootSummaryEffect(
    guildId: string,
    accessPolicy: AccessPolicy,
    roles: Role[],
    period: Period = DEFAULT_PERIOD,
  ) {
    const permissions = getEffectiveCapabilities(accessPolicy);

    const visibility = buildLootNpcVisibilityCondition(
      organizationLootRecordTable.npcVisibility,
      permissions,
      roles,
    );

    return Effect.gen(
      function* (this: LootStatsService) {
        const queries = buildMemberLootSummaryQueries(this.database, {
          guildId,
          dateFrom: (yield* currentStatsPeriodStart(period)) ?? null,
          visibility,
        });

        const [totals, latestNotable] = yield* Effect.all(
          [
            runLootStatsQuery(
              "loot-stats.member-summary-totals",
              queries.totals,
            ),
            runLootStatsQuery(
              "loot-stats.member-summary-latest",
              queries.latestNotable,
            ),
          ] as const,
          { concurrency: "unbounded" },
        );

        const latestByMember = new Map(
          latestNotable.map((row) => [
            row.member_id,
            {
              itemName: row.item_name,
              rarity: row.rarity ?? "HEROIC",
              createdAt: row.created_at.toISOString(),
            },
          ]),
        );

        return {
          members: totals.map((row) => ({
            memberId: row.member_id,
            userId: row.user_id,
            name: row.name,
            avatar: row.avatar,
            totalLoots: Number(row.total_loots),
            legendaryLoots: Number(row.legendary_loots),
            heroicLoots: Number(row.heroic_loots),
            lastNotableLoot: latestByMember.get(row.member_id) ?? null,
          })),
        };
      }.bind(this),
    ).pipe(
      withAdapterSpan("LootStatsService_getMemberLootSummary", "loot-stats"),
    );
  }

  private buildCacheKey(
    guildId: string,
    permissions: Capability[],
    roles: Role[],
    period: Period,
    world?: string,
    npcTypes?: ReadonlyArray<NpcType>,
    excludeColossus?: boolean,
  ): string {
    const accessFingerprint = new Bun.CryptoHasher("sha256")
      .update(
        createLootAccessFingerprint({
          organizationId: guildId,
          permissions,
          roles: toLootVisibilityRoles(roles),
        }),
      )
      .digest("base64url");

    const parts = ["loot-stats", guildId, accessFingerprint, period];

    if (world) parts.push(world);

    if (npcTypes?.length) parts.push(npcTypes.toSorted().join(","));

    if (excludeColossus) parts.push("no-colossus");

    return parts.join(":");
  }

  private getTimelineTruncUnit(period: Period): "hour" | "day" | "week" {
    switch (period) {
      case "24h":
      case "3d":
        return "hour";
      case "7d":
      case "14d":
      case "30d":
        return "day";
      case "90d":
      case "180d":
      case "all":
        return "week";
      default:
        return "day";
    }
  }

  private getTopContributors(
    query: ReturnType<typeof buildLootStatsQueries>["topContributors"],
  ) {
    return runLootStatsQuery("loot-stats.top-contributors", query).pipe(
      Effect.map((result): TopContributor[] =>
        result.map((row) => ({
          memberId: row.member_id,
          name: row.name,
          avatar: row.avatar,
          userId: row.user_id,
          count: Number(row.count),
          byRarity: {
            LEGENDARY: Number(row.legendary),
            HEROIC: Number(row.heroic),
            UNIQUE: Number(row.unique),
            UPGRADED: Number(row.upgraded),
          },
        })),
      ),
    );
  }
}

type OverviewRow = {
  total_loots: number;
  total_items: number;
  legendary_items: number;
  heroic_items: number;
  avg_item_level: string | null;
};

export const toLootStatsOverview = (
  row: OverviewRow | undefined,
): LootStatsOverview => ({
  totalLoots: Number(row?.total_loots ?? 0),
  totalItems: Number(row?.total_items ?? 0),
  legendaryItems: Number(row?.legendary_items ?? 0),
  heroicItems: Number(row?.heroic_items ?? 0),
  avgItemLevel: row?.avg_item_level
    ? Math.round(Number(row.avg_item_level))
    : 0,
});

const readLootStatsOverview = <E>(
  query: Effect.Effect<ReadonlyArray<OverviewRow>, E>,
) =>
  runLootStatsQuery("loot-stats.overview", query).pipe(
    Effect.map((result) => toLootStatsOverview(result[0])),
  );

type TimelineRow = {
  date: Date;
  rarity: ItemRarity | null;
  count: number;
};

export const readLootStatsRarityTimeline = <E>(
  query: Effect.Effect<ReadonlyArray<TimelineRow>, E>,
) =>
  runLootStatsQuery("loot-stats.timeline", query).pipe(
    Effect.map((result) => {
      const timelineMap = new Map<
        string,
        { total: number; byRarity: Partial<Record<ItemRarity, number>> }
      >();

      const rarityCounts = new Map<ItemRarity, number>();

      for (const row of result) {
        const date = row.date.toISOString();
        const entry = timelineMap.get(date) ?? { total: 0, byRarity: {} };
        const count = Number(row.count);
        entry.total += count;

        if (row.rarity) {
          entry.byRarity[row.rarity] =
            (entry.byRarity[row.rarity] ?? 0) + count;
          rarityCounts.set(
            row.rarity,
            (rarityCounts.get(row.rarity) ?? 0) + count,
          );
        }

        timelineMap.set(date, entry);
      }

      const rarityTotal = sum([...rarityCounts.values()]);

      const byRarity: Partial<Record<ItemRarity, RarityStats>> =
        Object.fromEntries(
          Array.from(rarityCounts, ([rarity, count]) => [
            rarity,
            {
              count,
              percentage: Math.round((count / rarityTotal) * 100 * 10) / 10,
            },
          ]),
        );

      const timeline = Array.from(timelineMap.entries()).map(
        ([date, data]): TimelinePoint => ({
          date,
          total: data.total,
          byRarity: data.byRarity,
        }),
      );

      return { byRarity, timeline };
    }),
  );

type TopNpcRow = {
  npc_id: number;
  name: string;
  type: NpcType | null;
  lvl: number | null;
  icon: string | null;
  count: number;
  legendary: number;
  heroic: number;
};

export const readLootStatsTopNpcs = <E>(
  query: Effect.Effect<ReadonlyArray<TopNpcRow>, E>,
) =>
  runLootStatsQuery("loot-stats.top-npcs", query).pipe(
    Effect.map((result): TopNpc[] =>
      result.map((row) => ({
        npcId: row.npc_id,
        name: row.name,
        type: row.type,
        lvl: row.lvl,
        icon: row.icon,
        count: Number(row.count),
        byRarity: {
          LEGENDARY: Number(row.legendary),
          HEROIC: Number(row.heroic),
        },
      })),
    ),
  );

type TopItemRow = {
  item_id: number;
  hid: string | null;
  name: string;
  icon: string;
  rarity: ItemRarity | null;
  lvl: number | null;
  count: number;
};

const readLootStatsTopItems = <E>(
  query: Effect.Effect<ReadonlyArray<TopItemRow>, E>,
) =>
  runLootStatsQuery("loot-stats.top-items", query).pipe(
    Effect.map((result) =>
      result.map((row) => ({
        itemId: row.item_id,
        hid: row.hid,
        name: row.name,
        icon: row.icon,
        rarity: row.rarity,
        lvl: row.lvl,
        count: Number(row.count),
      })),
    ),
    Effect.flatMap(
      Schema.decodeUnknownEffect(LootStatsResponseSchema.fields.topItems),
    ),
    Effect.map((items) => Array.from(items)),
  );
