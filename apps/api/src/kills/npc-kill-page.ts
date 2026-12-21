import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  lt,
  max,
  or,
  sql,
  sum,
  type SQL,
} from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import { Effect, Schema } from "effect";
import { FiniteNumber } from "@lootlog/schema/http-scalars";
import { stableJsonStringify } from "@lootlog/schema/stable-json";
import type { ApiDatabase } from "#src/database/drizzle/database";
import {
  UserNpcKillsResponse,
  type MemberKillsQuery,
  type UserNpcKillsQuery,
} from "#src/contracts/kills/schemas";
import { InvalidRequestError } from "@lootlog/protocol/http/errors";
import {
  currentStatsPeriodStart,
  resolveKillStatsPeriod,
} from "./kill-stats-period.js";
import {
  DEFAULT_PAGE_SIZE,
  decodePageCursor,
  toPage,
} from "#src/shared/keyset-page";
import {
  npcFields,
  decodeKillAggregate,
  type MemberKillSource,
  type UserKillSource,
} from "./kill-source.js";

type SortBy = "kills" | "level";

type SortOrder = "asc" | "desc";

export type NpcKillPageAfter = {
  readonly sortValue: number;
  readonly npcId: number;
};

type PageOptions = {
  readonly limit: number;
  readonly after?: NpcKillPageAfter | undefined;
  readonly sortBy?: SortBy | undefined;
  readonly sortOrder?: SortOrder | undefined;
  readonly includeOverview?: boolean;
};

const NpcKillPageCursor = Schema.Struct({
  filters: Schema.String,
  sortValue: FiniteNumber,
  npcId: FiniteNumber,
});

type KilledNpc = (typeof UserNpcKillsResponse.Type.items)[number];

export const resolveNpcKillPage = Effect.fnUntraced(function* (
  query: UserNpcKillsQuery | MemberKillsQuery,
) {
  const period = resolveKillStatsPeriod(query.period);

  const {
    cursor,
    limit = DEFAULT_PAGE_SIZE,
    ...filters
  } = { ...query, period };

  const fingerprint = new Bun.CryptoHasher("sha256")
    .update(stableJsonStringify(filters))
    .digest("base64url")
    .slice(0, 22);

  const after =
    cursor === undefined
      ? undefined
      : yield* decodePageCursor(NpcKillPageCursor, cursor);

  if (after && after.filters !== fingerprint)
    return yield* new InvalidRequestError({ code: "INVALID_CURSOR" });

  const periodStart = yield* currentStatsPeriodStart(period);

  const page = (npcs: ReadonlyArray<KilledNpc>) =>
    toPage([...npcs], limit, NpcKillPageCursor, (npc) => ({
      filters: fingerprint,
      sortValue:
        "sortBy" in query && query.sortBy === "level"
          ? npc.npcLvl
          : npc.totalKills,
      npcId: npc.npcId,
    }));

  return {
    limit,
    after,
    periodStart,
    npc: {
      ...filters,
      npcTypes: filters.npcTypes?.length ? filters.npcTypes : undefined,
    },
    page,
  };
});

const NpcKillPage = Schema.Struct({
  npcs: UserNpcKillsResponse.fields.items,
  total: Schema.Finite,
  totalParticipations: Schema.Finite,
  participationsByType: Schema.Record(Schema.String, Schema.Finite),
});

const buildNpcKillPageSql = (
  source: UserKillSource | MemberKillSource,
  condition: SQL | undefined,
  options: PageOptions,
) => {
  const query = new QueryBuilder();
  const direction = options.sortOrder === "asc" ? asc : desc;
  const beyond = options.sortOrder === "asc" ? gt : lt;

  const filtered = query.$with("filtered").as(
    query
      .select({
        ...npcFields(source),
        lastKilledAt: source.lastKilledAt,
        kills: source.kills,
      })
      .from(source)
      .where(condition),
  );

  const totals = query.$with("totals").as(
    query
      .select({
        npcId: filtered.npcId,
        totalKills: sql<number>`${sum(filtered.kills)}::float8`.as(
          "totalKills",
        ),
        npcLvl: max(filtered.npcLvl).as("npcLvl"),
      })
      .from(filtered)
      .groupBy(filtered.npcId),
  );

  const sortKey =
    options.sortBy === "level" ? totals.npcLvl : totals.totalKills;

  const { after } = options;

  const page = query.$with("page").as(
    query
      .select()
      .from(totals)
      .where(
        after
          ? or(
              beyond(sortKey, after.sortValue),
              and(eq(sortKey, after.sortValue), gt(totals.npcId, after.npcId)),
            )
          : undefined,
      )
      .orderBy(direction(sortKey), totals.npcId)
      .limit(options.limit),
  );

  const ranked = query.$with("ranked").as(
    query
      .selectDistinctOn([filtered.npcId], {
        npcId: filtered.npcId,
        npcName: filtered.npcName,
        npcType: filtered.npcType,
        npcLvl: filtered.npcLvl,
        npcProf: filtered.npcProf,
        npcIcon: filtered.npcIcon,
        totalKills: page.totalKills,
      })
      .from(filtered)
      .innerJoin(
        page,
        and(eq(page.npcId, filtered.npcId), eq(page.npcLvl, filtered.npcLvl)),
      )
      .orderBy(filtered.npcId, desc(filtered.lastKilledAt)),
  );

  const npcs = query
    .select({
      value: sql`coalesce(json_agg(${ranked} order by ${direction(options.sortBy === "level" ? ranked.npcLvl : ranked.totalKills)}, ${ranked.npcId}), '[]'::json)`,
    })
    .from(ranked);

  const types = query
    .select({
      npcType: filtered.npcType,
      kills: sql<number>`${sum(filtered.kills)}::float8`.as("kills"),
    })
    .from(filtered)
    .groupBy(filtered.npcType)
    .as("types");

  const participationsByType = query
    .select({
      value: sql`coalesce(json_object_agg(${types.npcType}, ${types.kills}), '{}'::json)`,
    })
    .from(types);

  return query
    .with(filtered, totals, page, ranked)
    .select({
      payload: sql`json_build_object(
      'npcs', (${npcs}),
      'total', ${count()},
      'totalParticipations', ${options.includeOverview ? sql`coalesce(${sum(totals.totalKills)}, 0)` : sql`0`},
      'participationsByType', ${options.includeOverview ? sql`(${participationsByType})` : sql`'{}'::json`}
    )`.as("payload"),
    })
    .from(totals)
    .getSQL();
};

const decodePage = decodeKillAggregate(NpcKillPage);

export const readNpcKillPage = Effect.fn("kills.npc-page")(function* (
  database: typeof ApiDatabase.Service,
  source: UserKillSource | MemberKillSource,
  condition: SQL | undefined,
  options: PageOptions,
) {
  const result = yield* database.execute(
    buildNpcKillPageSql(source, condition, options),
  );

  return yield* decodePage(result);
});
