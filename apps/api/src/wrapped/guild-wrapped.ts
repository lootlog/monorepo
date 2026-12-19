import { makeJsonCodec } from "@lootlog/database/redis-cache-fill";
import {
  getEffectiveCapabilities,
  type AccessPolicy,
} from "@lootlog/domain/access-policy";
import { stableJsonStringify } from "@lootlog/schema/stable-json";
import { and, eq, inArray } from "drizzle-orm";
import { DateTime, Effect, Option, Schema } from "effect";
import {
  GuildWrappedPayload,
  type GuildWrappedResponse,
} from "#src/contracts/loots/wrapped-schemas";
import type { ApiDatabase } from "#src/database/drizzle/database";
import {
  guildWrappedTable,
  memberTable,
} from "#src/database/drizzle/organization.schema";
import { organizationLootRecordTable } from "#src/database/drizzle/loot.schema";
import {
  readableRoles,
  visibilityCacheScope,
  visibilityFilter,
  type KillQueryRole,
} from "#src/kills/kill-query-support";
import { buildLootVisibilityCacheScope } from "#src/loots/loot-visibility-cache";
import { buildLootNpcVisibilityCondition } from "#src/loots/loot-visibility";
import { runLootStatsQuery } from "#src/loots/query/loot-stats-query";
import { inIntArray } from "#src/shared/sql-array";
import type { RedisService } from "#src/redis/redis.service";
import { makeInFlight } from "@lootlog/instrumentation/in-flight";
import {
  buildGuildLootHoursQuery,
  buildGuildWrappedKillQueries,
  buildOrganizationLootCountsQuery,
  buildWrappedPartiesQuery,
  buildWrappedSocialiteQuery,
} from "./guild-wrapped-query.js";
import {
  rankOrganization,
  summarizeGuildKillDays,
  summarizeLegendAwards,
  summarizeMemberAwards,
} from "./guild-wrapped-stats.js";
import { isWrappedCurrent } from "./user-wrapped-operations.js";
import { summarizeLegends, summarizeLootHours } from "./user-wrapped-stats.js";
import { wrappedYearRange } from "./user-wrapped.js";
import { readWrappedLegends } from "./wrapped-legend-names.js";
import {
  NO_LEGEND_TOTALS,
  type WrappedLegendTotals,
} from "./wrapped-legend-totals.js";
import {
  describeRarestLegend,
  pickRarestLegends,
} from "./wrapped-legends-stats.js";

const ORGANIZATION_COUNTS_TTL_SECONDS = 24 * 60 * 60;

const OrganizationLootCounts = Schema.Array(
  Schema.Struct({ guildId: Schema.String, loots: Schema.Finite }),
);

const decodePayload = Schema.decodeUnknownOption(GuildWrappedPayload);

const visibilityKeyOf = (scope: {
  readonly loots: ReturnType<typeof buildLootVisibilityCacheScope>;
  readonly kills: ReturnType<typeof visibilityCacheScope>;
}) =>
  new Bun.CryptoHasher("sha256")
    .update(stableJsonStringify(scope))
    .digest("hex");

export const makeGuildWrapped = (
  database: typeof ApiDatabase.Service,
  redis: Pick<RedisService, "getOrSetJson">,
  legendTotals: WrappedLegendTotals,
) => {
  const compute = Effect.fn("wrapped.guild-compute")(function* (
    guildId: string,
    year: number,
    accessPolicy: AccessPolicy,
    roles: ReadonlyArray<KillQueryRole>,
  ) {
    const range = wrappedYearRange(year);
    const capabilities = getEffectiveCapabilities(accessPolicy);

    const visibility = buildLootNpcVisibilityCondition(
      organizationLootRecordTable.npcVisibility,
      capabilities,
      [...roles],
    );

    const killQueries = buildGuildWrappedKillQueries(database, {
      guildId,
      range,
      visibility: visibilityFilter(accessPolicy, readableRoles(roles)),
    });

    const [hours, types, days, memberKills, counts] = yield* Effect.all(
      [
        runLootStatsQuery(
          "wrapped.guild-loot-hours",
          buildGuildLootHoursQuery(database, { guildId, range, visibility }),
        ),
        runLootStatsQuery("wrapped.guild-kill-types", killQueries.types),
        runLootStatsQuery("wrapped.guild-kill-days", killQueries.days),
        runLootStatsQuery("wrapped.guild-kill-members", killQueries.members),
        redis.getOrSetJson({
          key: `wrapped-organization-loots:v2:${year}`,
          codec: makeJsonCodec(OrganizationLootCounts),
          ttlSeconds: ORGANIZATION_COUNTS_TTL_SECONDS,
          factory: runLootStatsQuery(
            "wrapped.organization-loot-counts",
            buildOrganizationLootCountsQuery(database, range),
          ),
          onError: (error) =>
            Effect.logWarning("Wrapped ranking cache unavailable", error),
        }),
      ] as const,
      { concurrency: 3 },
    );

    const legendLootIds = hours.flatMap((hour) => hour.legendIds);
    const rareLootIds = hours.flatMap((hour) => hour.rareIds);

    const memberIds = memberKills.map((member) => member.memberId);

    const [legends, socialites, parties, members, totals] = yield* Effect.all(
      [
        legendLootIds.length
          ? readWrappedLegends(database, (id) => inIntArray(id, legendLootIds))
          : Effect.succeed([]),
        rareLootIds.length
          ? runLootStatsQuery(
              "wrapped.guild-socialite",
              buildWrappedSocialiteQuery(database, (id) =>
                inIntArray(id, rareLootIds),
              ),
            )
          : Effect.succeed([]),
        legendLootIds.length
          ? runLootStatsQuery(
              "wrapped.guild-legend-parties",
              buildWrappedPartiesQuery(database, legendLootIds),
            )
          : Effect.succeed([]),
        memberIds.length
          ? runLootStatsQuery(
              "wrapped.guild-members",
              database
                .select({ id: memberTable.id, name: memberTable.name })
                .from(memberTable)
                .where(
                  and(
                    eq(memberTable.guildId, guildId),
                    inArray(memberTable.id, memberIds),
                  ),
                ),
            )
          : Effect.succeed([]),
        legendLootIds.length
          ? legendTotals(year, { includePlayers: false })
          : Effect.succeed(NO_LEGEND_TOTALS),
      ] as const,
      { concurrency: "unbounded" },
    );

    const memberNames = new Map(
      members.map((member) => [member.id, member.name]),
    );

    const legendSummary = summarizeLegends(legends, new Set(), totals);
    const lootSummary = summarizeLootHours(hours);
    const [socialite] = socialites;

    const payload: GuildWrappedPayload = {
      year,
      loots: {
        total: lootSummary.total,
        unique: lootSummary.unique,
        heroic: lootSummary.heroic,
        legends: legendSummary.legends,
        bestDay: lootSummary.bestDay,
        bestMonth: lootSummary.bestMonth,
        firstLegend: legendSummary.firstLegend,
        luckyNpc: legendSummary.luckyNpc,
        luckyMap: legendSummary.luckyMap,
        rarestLegends: pickRarestLegends(legends, totals.items).map((entry) => {
          const party = parties.filter(
            (member) => member.lootId === entry.legend.lootId,
          );

          return {
            ...describeRarestLegend(entry, party),
            ownerName:
              entry.legend.ownerName ??
              (entry.legend.solo ? (party[0]?.name ?? null) : null),
          };
        }),
      },
      kills: {
        ...summarizeGuildKillDays(days),
        byType: types.toSorted((left, right) => right.kills - left.kills),
      },
      awards: {
        ...summarizeLegendAwards(legends, parties),
        ...summarizeMemberAwards(
          memberKills.flatMap((member) => {
            const name = memberNames.get(member.memberId);

            return name ? [{ ...member, name }] : [];
          }),
        ),
        socialite:
          socialite && socialite.teammates > 0
            ? { name: socialite.name, teammates: socialite.teammates }
            : null,
      },
      standing: rankOrganization(counts, guildId),
    };

    return payload;
  });

  const inFlight = makeInFlight<GuildWrappedResponse, unknown>();

  const read = Effect.fn("wrapped.guild")(function* (
    guildId: string,
    year: number,
    visibilityKey: string,
    accessPolicy: AccessPolicy,
    roles: ReadonlyArray<KillQueryRole>,
  ) {
    const now = yield* DateTime.nowAsDate;

    const [stored] = yield* database
      .select()
      .from(guildWrappedTable)
      .where(
        and(
          eq(guildWrappedTable.guildId, guildId),
          eq(guildWrappedTable.year, year),
          eq(guildWrappedTable.visibilityKey, visibilityKey),
        ),
      );

    const current =
      stored &&
      isWrappedCurrent(
        { computedAt: stored.computedAt, year, complete: true },
        now,
      )
        ? Option.getOrUndefined(decodePayload(stored.payload))
        : undefined;

    if (stored && current) {
      const response: GuildWrappedResponse = {
        ...current,
        computedAt: stored.computedAt.toISOString(),
      };

      return response;
    }

    const payload = yield* compute(guildId, year, accessPolicy, roles);

    yield* database
      .insert(guildWrappedTable)
      .values({ guildId, year, visibilityKey, payload, computedAt: now })
      .onConflictDoUpdate({
        target: [
          guildWrappedTable.guildId,
          guildWrappedTable.year,
          guildWrappedTable.visibilityKey,
        ],
        set: { payload, computedAt: now },
      });

    const response: GuildWrappedResponse = {
      ...payload,
      computedAt: now.toISOString(),
    };

    return response;
  });

  return (
    guildId: string,
    year: number,
    accessPolicy: AccessPolicy,
    roles: ReadonlyArray<KillQueryRole>,
  ) => {
    const visibilityKey = visibilityKeyOf({
      loots: buildLootVisibilityCacheScope(
        getEffectiveCapabilities(accessPolicy),
        roles,
      ),
      kills: visibilityCacheScope(accessPolicy, readableRoles(roles)),
    });

    return inFlight(
      `${guildId}:${year}:${visibilityKey}`,
      read(guildId, year, visibilityKey, accessPolicy, roles),
    );
  };
};

export type GuildWrapped = ReturnType<typeof makeGuildWrapped>;
