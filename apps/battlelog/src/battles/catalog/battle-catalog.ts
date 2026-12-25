import { battleListColumns } from "./battle-list-columns.js";
import {
  PermissionDeniedError,
  ResourceNotFoundError,
} from "@lootlog/protocol/http/errors";
import { withAdapterSpan } from "@lootlog/instrumentation/operation";
import { and, eq } from "drizzle-orm";
import { Effect } from "effect";
import type { BattleListQuery } from "#src/battles/catalog/query-battles";
import type { BattleUpdate } from "#src/battles/catalog/update-battle";
import type { BattleListFilter } from "#src/battles/catalog/battle-list-filter.service";
import type { BattlePagination } from "#src/battles/analytics/pagination.service";
import type { DrizzleDatabase } from "#src/database/database";
import { battles, battleTimelines, type Battle } from "#src/database/schema";

type BattleLookup = NonNullable<
  NonNullable<
    Parameters<DrizzleDatabase["query"]["battles"]["findFirst"]>[0]
  >["where"]
>;

type BattleCatalogDatabase = Pick<DrizzleDatabase, "select" | "update"> & {
  query: {
    battles: Pick<DrizzleDatabase["query"]["battles"], "findFirst">;
  };
};

const readableBattle = (id: string, userId: string | null) =>
  Effect.fnUntraced(function* <T extends Pick<Battle, "userId" | "public">>(
    battle: T | undefined,
  ) {
    if (!battle || (userId === null && !battle.public))
      return yield* new ResourceNotFoundError(`Battle with ID ${id} not found`);

    if (!battle.public && battle.userId !== userId)
      return yield* new PermissionDeniedError(
        "Access denied: Battle is private",
      );

    return battle;
  });

export const findReadableBattle = Effect.fnUntraced(function* <
  T extends Pick<Battle, "userId" | "public">,
  E,
>(
  drizzle: Pick<DrizzleDatabase, "select">,
  id: string,
  userId: string | null,
  findBattle: (where: BattleLookup) => Effect.Effect<T | undefined, E>,
) {
  const visible = userId === null ? { id, public: true } : { id };

  const timelineOwner = drizzle
    .select({ userId: battleTimelines.userId })
    .from(battleTimelines)
    .where(eq(battleTimelines.battleId, id));

  const ownerScoped = yield* findBattle({
    ...visible,
    OR: [
      ...(userId === null ? [] : [{ userId }]),
      { RAW: (battle) => eq(battle.userId, timelineOwner) },
    ],
  });

  const battle = ownerScoped ?? (yield* findBattle(visible));

  return yield* readableBattle(id, userId)(battle);
});

export const makeBattleCatalog = (
  drizzle: BattleCatalogDatabase,
  paginationService: BattlePagination,
  battleListFilterService: BattleListFilter,
) => {
  const getDashboardBattles = Effect.fnUntraced(function* (
    query: BattleListQuery,
    userId: string,
  ) {
    const filter = yield* battleListFilterService.buildFilterConditions(
      query,
      userId,
    );

    const { data, pagination } = yield* paginationService.paginateBattles(
      filter,
      query,
    );

    return {
      battles: data.map((battle) => ({
        ...battle,
        createdAt: battle.createdAt.toISOString(),
      })),
      pagination,
    };
  });

  const getBattleFromDatabase = (id: string, userId: string | null) =>
    findReadableBattle(drizzle, id, userId, (where) =>
      drizzle.query.battles.findFirst({
        where,
        columns: { ...battleListColumns, userId: true, duration: true },
        with: { warriors: { columns: { battleId: false } } },
      }),
    ).pipe(
      withAdapterSpan("Battles_getFromDatabase", "battlelog-infrastructure"),
      Effect.map(({ userId: _userId, createdAt, ...battle }) => ({
        ...battle,
        createdAt: createdAt.toISOString(),
      })),
    );

  const updateBattle = Effect.fnUntraced(function* (
    id: string,
    update: BattleUpdate,
    userId: string,
  ) {
    const [updated] = yield* drizzle
      .update(battles)
      .set({ public: update.public, updatedAt: new Date() })
      .where(and(eq(battles.id, id), eq(battles.userId, userId)))
      .returning({ public: battles.public })
      .pipe(withAdapterSpan("Battles_update", "battlelog-infrastructure"));

    if (!updated)
      return yield* new ResourceNotFoundError(`Battle with ID ${id} not found`);

    return updated;
  });

  return {
    getBattleFromDatabase,
    getDashboardBattles,
    getPublicBattle: (id: string) => getBattleFromDatabase(id, null),
    updateBattle,
  };
};
