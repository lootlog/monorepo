import {
  and,
  asc,
  desc,
  eq,
  getColumns,
  gte,
  inArray,
  isNotNull,
  lte,
  ne,
  notInArray,
  sql,
  type SQLWrapper,
} from "drizzle-orm";
import { Effect } from "effect";
import type { DrizzleDatabase } from "#src/database/database";
import {
  battles,
  battleWarriorFilters,
  battleWarriors,
} from "#src/database/schema";
import type { BattleAnalyticsQuery } from "./battle-analytics-query.service.js";
import type {
  BattleStatisticsQuery,
  PlayerVsPlayerQuery,
} from "./query-battle-statistics.js";
import type {
  AbyssSeason,
  BattleDurationStats,
  BattleStreak,
  HeadToHeadRecord,
} from "./battle-statistics-response.js";
import { filterAndSortHeadToHeadRecords } from "./head-to-head-calculator.service.js";
import { battleSummaryCalculator } from "./battle-summary-calculator.service.js";

import { selectedWarriorOrder } from "#src/battles/battle-warrior-query";

type WarriorSnapshotFields = keyof HeadToHeadRecord["lastBattleUserWarrior"];

const warriorSnapshotSelection = <
  T extends Record<WarriorSnapshotFields, SQLWrapper>,
>(
  warrior: T,
): Pick<T, WarriorSnapshotFields> => ({
  name: warrior.name,
  icon: warrior.icon,
  prof: warrior.prof,
  lvl: warrior.lvl,
  fireDamage: warrior.fireDamage,
  frostDamage: warrior.frostDamage,
  lightningDamage: warrior.lightningDamage,
  poisonDamageTaken: warrior.poisonDamageTaken,
  woundDamageTaken: warrior.woundDamageTaken,
  critWoundDamageTaken: warrior.critWoundDamageTaken,
});

const warriorSnapshotJson = (
  warrior: Record<WarriorSnapshotFields, SQLWrapper>,
) =>
  sql<HeadToHeadRecord["lastBattleUserWarrior"]>`jsonb_build_object(${sql.join(
    Object.entries(warriorSnapshotSelection(warrior)).flatMap(
      ([field, value]) => [sql.raw(`'${field}'`), sql`${value}`],
    ),
    sql`, `,
  )})`;

const snapshotColumns = {
  originalId: battleWarriors.originalId,
  name: battleWarriors.name,
  icon: battleWarriors.icon,
  prof: battleWarriors.prof,
  lvl: battleWarriors.lvl,
  team: battleWarriors.team,
  ph: battleWarriors.ph,
  fireDamage: battleWarriors.fireDamage,
  frostDamage: battleWarriors.frostDamage,
  lightningDamage: battleWarriors.lightningDamage,
  poisonDamageTaken: battleWarriors.poisonDamageTaken,
  woundDamageTaken: battleWarriors.woundDamageTaken,
  critWoundDamageTaken: battleWarriors.critWoundDamageTaken,
};

const duelTotalColumns = {
  damageDealt: battleWarriors.damageDealt,
  criticalHits: battleWarriors.criticalHits,
  evasions: battleWarriors.evasions,
  blocks: battleWarriors.blocks,
  verycrit: battleWarriors.legbonVerycrit,
  curse: battleWarriors.legbonCurse,
  lastheal: battleWarriors.legbonLastheal,
  holytouch: battleWarriors.legbonHolytouch,
  glare: battleWarriors.legbonGlare,
  cleanse: battleWarriors.legbonCleanse,
  anguish: battleWarriors.legbonAnguish,
};

const wonBy = (user: { team: SQLWrapper }) =>
  sql<boolean>`not ${battles.hasFlee} and ${user.team} = ${battles.winningTeam}`;

const lostBy = (user: { team: SQLWrapper }) =>
  sql<boolean>`not ${battles.hasFlee} and ${user.team} <> ${battles.winningTeam} and ${user.team} = ${battles.losingTeam}`;

export const makeBattleAnalyticsRead = (
  db: Pick<DrizzleDatabase, "select">,
  queryModule: BattleAnalyticsQuery,
) => {
  const source = (
    userId: string,
    query: Partial<BattleStatisticsQuery>,
    characterIds: string[],
    options: {
      hasFlee?: boolean | undefined;
      ph?: boolean | undefined;
      allTypes?: boolean | undefined;
      opponentId?: string | undefined;
      excludeBattleId?: string | undefined;
      ratingDelta?: boolean | undefined;
      rating?: boolean | undefined;
      requireOpponent?: boolean | undefined;
    } = {},
  ) => {
    const ownedBy = (battle: typeof battles) =>
      and(
        eq(battleWarriorFilters.userId, battle.userId),
        eq(battleWarriorFilters.battleId, battle.id),
      );

    const user = db
      .select({
        originalId: battleWarriorFilters.originalId,
        team: battleWarriorFilters.team,
        ph: battleWarriorFilters.ph,
        lvl: battleWarriorFilters.lvl,
      })
      .from(battleWarriorFilters)
      .where(
        and(
          ownedBy(battles),
          inArray(battleWarriorFilters.originalId, characterIds),
        ),
      )
      .orderBy(...selectedWarriorOrder(battles, battleWarriorFilters))
      .limit(1)
      .as("analytics_user");

    const opponent = db
      .select({
        originalId: battleWarriorFilters.originalId,
        name: battleWarriorFilters.name,
        lvl: battleWarriorFilters.lvl,
      })
      .from(battleWarriorFilters)
      .where(
        and(
          ownedBy(battles),
          notInArray(battleWarriorFilters.originalId, characterIds),
        ),
      )
      .orderBy(asc(battleWarriorFilters.originalId))
      .limit(1)
      .as("analytics_opponent");

    const buildWhere = options.allTypes
      ? queryModule.buildCombatProfileWhere
      : queryModule.buildAnalyticsWhere;

    const where = and(
      buildWhere(battles, {
        userId,
        world: query.world,
        ...queryModule.getDateRangeFilter(query),
        matchmaking: query.matchmaking,
        characterIds,
        phFilter: options.ph ?? query.ph,
        hasFlee: options.hasFlee,
        ratingDeltaNotNull: options.ratingDelta,
        ratingNotNull: options.rating,
      }),
      query.minLevel === undefined
        ? undefined
        : gte(opponent.lvl, query.minLevel),
      query.maxLevel === undefined
        ? undefined
        : lte(opponent.lvl, query.maxLevel),
      options.opponentId === undefined
        ? undefined
        : queryModule.warriorExists(
            battles,
            eq(battleWarriorFilters.originalId, options.opponentId),
          ),
      options.excludeBattleId === undefined
        ? undefined
        : ne(battles.id, options.excludeBattleId),
      options.requireOpponent ? isNotNull(opponent.originalId) : undefined,
    );

    return { user, opponent, where };
  };

  const getDuration = Effect.fnUntraced(function* (
    userId: string,
    query: BattleStatisticsQuery,
    characterIds: string[],
  ): Effect.fn.Return<BattleDurationStats, unknown> {
    const { user, opponent, where } = source(userId, query, characterIds, {
      hasFlee: false,
    });

    const [[row], fastest, longest] = yield* Effect.all(
      [
        db
          .select({
            avgWinDuration:
              sql<number>`coalesce(avg(${battles.duration}) filter (where ${user.team} = ${battles.winningTeam}), 0)`.mapWith(
                Number,
              ),
            avgLossDuration:
              sql<number>`coalesce(avg(${battles.duration}) filter (where ${user.team} <> ${battles.winningTeam}), 0)`.mapWith(
                Number,
              ),
          })
          .from(battles)
          .innerJoinLateral(user, sql`true`)
          .leftJoinLateral(opponent, sql`true`)
          .where(where),
        db
          .select({ duration: battles.duration, battleId: battles.id })
          .from(battles)
          .innerJoinLateral(user, sql`true`)
          .leftJoinLateral(opponent, sql`true`)
          .where(where)
          .orderBy(asc(battles.duration), asc(battles.id))
          .limit(1),
        db
          .select({ duration: battles.duration, battleId: battles.id })
          .from(battles)
          .innerJoinLateral(user, sql`true`)
          .leftJoinLateral(opponent, sql`true`)
          .where(where)
          .orderBy(desc(battles.duration), desc(battles.id))
          .limit(1),
      ],
      { concurrency: "unbounded" },
    );

    return {
      avgWinDuration: Math.round(row?.avgWinDuration ?? 0),
      avgLossDuration: Math.round(row?.avgLossDuration ?? 0),
      fastest: fastest[0] ?? null,
      longest: longest[0] ?? null,
    };
  });

  const getStreak = Effect.fnUntraced(function* (
    userId: string,
    query: BattleStatisticsQuery,
    characterIds: string[],
  ): Effect.fn.Return<BattleStreak, unknown> {
    const { user, opponent, where } = source(userId, query, characterIds, {
      hasFlee: false,
    });

    const isWin = sql<boolean>`${user.team} = ${battles.winningTeam}`;

    const ranked = db
      .select({
        isWin: isWin.as("is_win"),
        position:
          sql<number>`row_number() over (order by ${battles.id} desc)`.as(
            "position",
          ),
        run: sql<number>`row_number() over (order by ${battles.id} desc) - row_number() over (partition by ${isWin} order by ${battles.id} desc)`.as(
          "run",
        ),
      })
      .from(battles)
      .innerJoinLateral(user, sql`true`)
      .leftJoinLateral(opponent, sql`true`)
      .where(where)
      .as("ranked_battles");

    const runs = db
      .select({
        isWin: ranked.isWin,
        length: sql<number>`count(*)`.as("length"),
        start: sql<number>`min(${ranked.position})`.as("start"),
      })
      .from(ranked)
      .groupBy(ranked.isWin, ranked.run)
      .as("battle_runs");

    const [row] = yield* db
      .select({
        currentWin: sql<
          boolean | null
        >`bool_or(${runs.isWin}) filter (where ${runs.start} = 1)`,
        currentCount:
          sql<number>`coalesce(max(${runs.length}) filter (where ${runs.start} = 1), 0)`.mapWith(
            Number,
          ),
        wins: sql<number>`coalesce(max(${runs.length}) filter (where ${runs.isWin}), 0)`.mapWith(
          Number,
        ),
        losses:
          sql<number>`coalesce(max(${runs.length}) filter (where not ${runs.isWin}), 0)`.mapWith(
            Number,
          ),
      })
      .from(runs);

    if (!row || row.currentWin === null)
      return battleSummaryCalculator.getEmptyStreak();

    return {
      current: {
        type: row.currentWin ? "wins" : "losses",
        count: row.currentCount,
      },
      longest: { wins: row.wins, losses: row.losses },
    };
  });

  const getPhGrowth = Effect.fnUntraced(function* (
    userId: string,
    query: BattleStatisticsQuery,
    characterIds: string[],
  ) {
    const { user, opponent, where } = source(userId, query, characterIds, {
      ph: true,
    });

    const rows = yield* db
      .select({
        date: battles.createdAt,
        ph: user.ph,
        cumulativePh:
          sql<number>`sum(${user.ph}) over (order by ${battles.id} rows unbounded preceding)`.mapWith(
            Number,
          ),
        battleId: battles.id,
      })
      .from(battles)
      .innerJoinLateral(user, sql`true`)
      .leftJoinLateral(opponent, sql`true`)
      .where(where)
      .orderBy(asc(battles.id));

    return rows.map((row) => ({ ...row, date: row.date.toISOString() }));
  });

  const getRatingGrowth = Effect.fnUntraced(function* (
    userId: string,
    query: BattleStatisticsQuery,
    characterIds: string[],
  ) {
    const { user, opponent, where } = source(
      userId,
      { ...query, matchmaking: true },
      characterIds,
      { rating: true, ratingDelta: true },
    );

    const rows = yield* db
      .select({
        date: battles.createdAt,
        ratingDelta: battles.ratingDelta,
        rating: battles.rating,
        battleId: battles.id,
      })
      .from(battles)
      .innerJoinLateral(user, sql`true`)
      .leftJoinLateral(opponent, sql`true`)
      .where(where)
      .orderBy(asc(battles.id));

    return rows.map((row) => ({
      ...row,
      date: row.date.toISOString(),
      ratingDelta: row.ratingDelta ?? 0,
      rating: row.rating ?? 0,
    }));
  });

  const opponentRecords = (
    userId: string,
    query: BattleStatisticsQuery,
    characterIds: string[],
    ratingOnly = false,
  ) => {
    const { user, opponent, where } = source(userId, query, characterIds, {
      hasFlee: false,
      ratingDelta: ratingOnly,
    });

    const partition = sql`partition by ${opponent.originalId}`;

    const ranked = db
      .select({
        opponentId: sql<string>`${opponent.originalId}`.as("opponent_id"),
        lastBattleId: sql<string>`${battles.id}`.as("last_battle_id"),
        userOriginalId: sql<string>`${user.originalId}`.as("user_original_id"),
        lastBattleDate: battles.createdAt,
        lastBattleResult: sql<
          "won" | "lost"
        >`case when ${user.team} = ${battles.winningTeam} then 'won' else 'lost' end`.as(
          "battle_result",
        ),
        wins: sql<number>`count(*) filter (where ${user.team} = ${battles.winningTeam}) over (${partition})`
          .mapWith(Number)
          .as("wins"),
        losses:
          sql<number>`count(*) filter (where ${user.team} <> ${battles.winningTeam} and ${user.team} = ${battles.losingTeam}) over (${partition})`
            .mapWith(Number)
            .as("losses"),
        totalRatingDelta:
          sql<number>`coalesce(sum(${battles.ratingDelta}) over (${partition}), 0)`
            .mapWith(Number)
            .as("total_rating_delta"),
        battlesWithRating:
          sql<number>`count(*) filter (where ${battles.ratingDelta} <> 0) over (${partition})`
            .mapWith(Number)
            .as("battles_with_rating"),
        position:
          sql<number>`row_number() over (${partition} order by ${battles.id} desc)`.as(
            "position",
          ),
      })
      .from(battles)
      .innerJoinLateral(user, sql`true`)
      .leftJoinLateral(opponent, sql`true`)
      .where(where)
      .as("opponent_records");

    const latest = db
      .select()
      .from(ranked)
      .where(and(eq(ranked.position, 1), isNotNull(ranked.opponentId)))
      .as("latest_opponent_records");

    const latestUser = db
      .select(snapshotColumns)
      .from(battleWarriors)
      .where(
        and(
          eq(battleWarriors.battleId, latest.lastBattleId),
          eq(battleWarriors.originalId, latest.userOriginalId),
        ),
      )
      .as("latest_user");

    const latestOpponent = db
      .select(snapshotColumns)
      .from(battleWarriors)
      .where(
        and(
          eq(battleWarriors.battleId, latest.lastBattleId),
          eq(battleWarriors.originalId, latest.opponentId),
        ),
      )
      .as("latest_opponent");

    return db
      .select({
        opponentId: latest.opponentId,
        opponentName: latestOpponent.name,
        opponentIcon: latestOpponent.icon,
        opponentProf: latestOpponent.prof,
        opponentLvl: latestOpponent.lvl,
        lastBattleDate: latest.lastBattleDate,
        lastBattleResult: latest.lastBattleResult,
        wins: latest.wins,
        losses: latest.losses,
        totalRatingDelta: latest.totalRatingDelta,
        battlesWithRating: latest.battlesWithRating,
        position: latest.position,
        lastBattleUserWarrior:
          warriorSnapshotJson(latestUser).as("user_snapshot"),
        lastBattleOpponentWarrior:
          warriorSnapshotJson(latestOpponent).as("opponent_snapshot"),
      })
      .from(latest)
      .innerJoinLateral(latestUser, sql`true`)
      .innerJoinLateral(latestOpponent, sql`true`)
      .orderBy(desc(latest.lastBattleDate));
  };

  const getHeadToHead = Effect.fnUntraced(function* (
    userId: string,
    query: BattleStatisticsQuery,
    characterIds: string[],
  ) {
    const rows = yield* opponentRecords(userId, query, characterIds);

    const records = rows.map(
      ({
        position: _position,
        battlesWithRating,
        totalRatingDelta,
        ...row
      }) => ({
        ...row,
        totalBattles: row.wins + row.losses,
        winRate:
          row.wins + row.losses > 0
            ? (row.wins / (row.wins + row.losses)) * 100
            : 0,
        lastBattleDate: row.lastBattleDate.toISOString(),
        ...(query.matchmaking && {
          totalRatingDelta,
          avgRatingDelta:
            battlesWithRating > 0
              ? Math.round((totalRatingDelta / battlesWithRating) * 100) / 100
              : 0,
        }),
      }),
    );

    return filterAndSortHeadToHeadRecords(records, query);
  });

  const getRatingByOpponent = Effect.fnUntraced(function* (
    userId: string,
    query: BattleStatisticsQuery,
    characterIds: string[],
  ) {
    const rows = yield* opponentRecords(
      userId,
      { ...query, matchmaking: true },
      characterIds,
      true,
    );

    return rows
      .map((row) => ({
        opponentId: row.opponentId,
        opponentName: row.opponentName,
        opponentIcon: row.opponentIcon,
        opponentProf: row.opponentProf,
        opponentLvl: row.opponentLvl,
        wins: row.wins,
        losses: row.losses,
        totalBattles: row.wins + row.losses,
        totalRatingDelta: row.totalRatingDelta,
        avgRatingDelta:
          row.battlesWithRating > 0
            ? Math.round((row.totalRatingDelta / row.battlesWithRating) * 100) /
              100
            : 0,
        lastBattleDate: row.lastBattleDate.toISOString(),
      }))
      .sort((left, right) => right.totalRatingDelta - left.totalRatingDelta);
  });

  const getSeasons = Effect.fnUntraced(function* (
    userId: string,
    characterIds: string[],
  ): Effect.fn.Return<AbyssSeason[], unknown> {
    const { user, opponent, where } = source(
      userId,
      { matchmaking: true },
      characterIds,
      { allTypes: true },
    );

    const gaps = db
      .select({
        createdAt: battles.createdAt,
        id: battles.id,
        rating: battles.rating,
        pointsGained: battles.pointsGained,
        ratingDelta: battles.ratingDelta,
        isWin: wonBy(user).as("is_win"),
        isLoss: lostBy(user).as("is_loss"),
        startsSeason:
          sql<number>`case when ${battles.createdAt} - lag(${battles.createdAt}) over (order by ${battles.id}) > interval '14 days' then 1 else 0 end`.as(
            "starts_season",
          ),
      })
      .from(battles)
      .innerJoinLateral(user, sql`true`)
      .leftJoinLateral(opponent, sql`true`)
      .where(where)
      .as("season_gaps");

    const grouped = db
      .select({
        createdAt: gaps.createdAt,
        id: gaps.id,
        rating: gaps.rating,
        pointsGained: gaps.pointsGained,
        ratingDelta: gaps.ratingDelta,
        isWin: gaps.isWin,
        isLoss: gaps.isLoss,
        season:
          sql<number>`sum(${gaps.startsSeason}) over (order by ${gaps.id} rows unbounded preceding)`.as(
            "season",
          ),
      })
      .from(gaps)
      .as("season_battles");

    const rows = yield* db
      .select({
        startedAt: sql<Date>`min(${grouped.createdAt})`.mapWith(
          battles.createdAt,
        ),
        endedAt: sql<Date>`max(${grouped.createdAt})`.mapWith(
          battles.createdAt,
        ),
        totalBattles: sql<number>`count(*)`.mapWith(Number),
        wins: sql<number>`count(*) filter (where ${grouped.isWin})`.mapWith(
          Number,
        ),
        losses: sql<number>`count(*) filter (where ${grouped.isLoss})`.mapWith(
          Number,
        ),
        totalRatingDelta:
          sql<number>`coalesce(sum(${grouped.ratingDelta}), 0)`.mapWith(Number),
        peakRating: sql<number | null>`max(${grouped.rating})`,
        totalPointsGained: sql<
          number | null
        >`sum(${grouped.pointsGained})`.mapWith((value) =>
          value === null ? null : Number(value),
        ),
      })
      .from(grouped)
      .groupBy(grouped.season)
      .orderBy(desc(sql`min(${grouped.createdAt})`));

    return rows.map((row) => ({
      ...row,
      id: `abyss-${row.startedAt.getTime()}-${row.endedAt.getTime()}`,
      startedAt: row.startedAt.toISOString(),
      endedAt: row.endedAt.toISOString(),
      winRate:
        row.wins + row.losses > 0
          ? Math.round((row.wins / (row.wins + row.losses)) * 10000) / 100
          : 0,
    }));
  });

  const getPlayerVsPlayerCount = Effect.fnUntraced(function* (
    userId: string,
    query: PlayerVsPlayerQuery,
    characterIds: string[],
  ) {
    const { user, opponent, where } = source(userId, query, characterIds, {
      opponentId: query.opponentId,
      excludeBattleId: query.excludeBattleId,
      requireOpponent: true,
    });

    const [row] = yield* db
      .select({ total: sql<number>`count(*)`.mapWith(Number) })
      .from(battles)
      .innerJoinLateral(user, sql`true`)
      .leftJoinLateral(opponent, sql`true`)
      .where(where);

    return row?.total ?? 0;
  });

  const getPlayerVsPlayerPage = Effect.fnUntraced(function* (
    userId: string,
    query: PlayerVsPlayerQuery,
    characterIds: string[],
    page: { offset: number; size: number },
  ) {
    const { user, opponent, where } = source(userId, query, characterIds, {
      opponentId: query.opponentId,
      excludeBattleId: query.excludeBattleId,
      requireOpponent: true,
    });

    const selectedOpponent = db
      .select(snapshotColumns)
      .from(battleWarriors)
      .where(
        and(
          eq(battleWarriors.battleId, battles.id),
          eq(battleWarriors.originalId, query.opponentId),
        ),
      )
      .as("selected_opponent");

    const selectedUser = db
      .select(snapshotColumns)
      .from(battleWarriors)
      .where(
        and(
          eq(battleWarriors.battleId, battles.id),
          eq(battleWarriors.originalId, user.originalId),
        ),
      )
      .as("selected_user");

    const rows = yield* db
      .select({
        battleId: battles.id,
        createdAt: battles.createdAt,
        duration: battles.duration,
        winner: battles.winner,
        loser: battles.loser,
        hasFlee: battles.hasFlee,
        matchmaking: battles.matchmaking,
        ratingDelta: battles.ratingDelta,
        userRating: battles.rating,
        opponentRating: battles.opponentRating,
        userWarrior: warriorSnapshotSelection(selectedUser),
        opponentWarrior: warriorSnapshotSelection(selectedOpponent),
      })
      .from(battles)
      .innerJoinLateral(user, sql`true`)
      .leftJoinLateral(opponent, sql`true`)
      .where(where)
      .innerJoinLateral(selectedOpponent, sql`true`)
      .innerJoinLateral(selectedUser, sql`true`)
      .orderBy(desc(battles.id))
      .limit(page.size)
      .offset(page.offset);

    return rows.map((row) => ({
      ...row,
      createdAt: row.createdAt.toISOString(),
    }));
  });

  const getDuels = (
    userId: string,
    range: Required<Pick<BattleStatisticsQuery, "startDate" | "endDate">>,
    characterIds: string[],
  ) => {
    const { user, opponent, where } = source(userId, range, characterIds);

    const totals = db
      .select(duelTotalColumns)
      .from(battleWarriors)
      .where(
        and(
          eq(battleWarriors.battleId, battles.id),
          eq(battleWarriors.originalId, user.originalId),
        ),
      )
      .as("duel_totals");

    return db
      .select({
        fled: battles.hasFlee,
        won: wonBy(user),
        lost: lostBy(user),
        level: user.lvl,
        opponentId: opponent.originalId,
        opponentName: opponent.name,
        opponentLevel: opponent.lvl,
        totals: getColumns(totals),
      })
      .from(battles)
      .innerJoinLateral(user, sql`true`)
      .leftJoinLateral(opponent, sql`true`)
      .innerJoinLateral(totals, sql`true`)
      .where(where)
      .orderBy(asc(battles.id));
  };

  return {
    getDuels,
    getDuration,
    getStreak,
    getPhGrowth,
    getRatingGrowth,
    getHeadToHead,
    getRatingByOpponent,
    getSeasons,
    getPlayerVsPlayerCount,
    getPlayerVsPlayerPage,
  };
};

export type BattleAnalyticsRead = ReturnType<typeof makeBattleAnalyticsRead>;
