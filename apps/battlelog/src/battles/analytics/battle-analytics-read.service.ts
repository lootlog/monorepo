import { MARGONEM_TIME_ZONE } from "@lootlog/datetime";
import { battleAnalyticsPaging as paging } from "./battle-analytics-paging.service.js";
import {
  and,
  asc,
  count,
  sum,
  min,
  max,
  desc,
  eq,
  gte,
  lte,
  notInArray,
  or,
  getColumns,
  isNotNull,
  ne,
  sql,
  type SQLWrapper,
} from "drizzle-orm";
import { Effect } from "effect";
import type { DrizzleDatabase } from "#src/database/database";
import { warriorExists } from "#src/battles/battle-warrior-query";
import {
  battles,
  battleWarriors,
  battleWarriorFilters,
} from "#src/database/schema";
import {
  lostBy,
  wonBy,
  type BattleAnalyticsQuery,
} from "./battle-analytics-query.service.js";
import type {
  BattleStatisticsQuery,
  PlayerVsPlayerQuery,
} from "./query-battle-statistics.js";
import {
  emptyBattleRecords,
  type AbyssSeason,
  type BattleRecords,
  type HeadToHeadRecord,
} from "./battle-statistics-response.js";

const warriorSnapshotColumns = {
  name: battleWarriors.name,
  icon: battleWarriors.icon,
  prof: battleWarriors.prof,
  lvl: battleWarriors.lvl,
  fireDamage: battleWarriors.fireDamage,
  frostDamage: battleWarriors.frostDamage,
  lightningDamage: battleWarriors.lightningDamage,
  poisonDamageTaken: battleWarriors.poisonDamageTaken,
  woundDamageTaken: battleWarriors.woundDamageTaken,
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

const ratingSummary = (
  totalRatingDelta: number,
  battlesWithRating: number,
) => ({
  totalRatingDelta,
  avgRatingDelta:
    battlesWithRating > 0
      ? roundMetric(totalRatingDelta / battlesWithRating)
      : 0,
});

const roundMetric = (value: number) => Math.round(value * 100) / 100;

const total = (column: SQLWrapper) =>
  sql<number>`coalesce(${sum(column)},0)`.mapWith(Number);

export const makeBattleAnalyticsRead = (
  db: Pick<DrizzleDatabase, "select">,
  queryModule: BattleAnalyticsQuery,
) => {
  const { source } = queryModule;

  const getCombatProfile = Effect.fnUntraced(function* (
    userId: string,
    query: BattleStatisticsQuery,
    characterIds: string[],
  ) {
    const user = queryModule.selectedUser(characterIds);

    const participant = and(
      eq(battleWarriors.battleId, battles.id),
      eq(battleWarriors.originalId, user.originalId),
    );

    const conditions = and(
      queryModule.historyWhere(userId, query, characterIds),
      query.minLevel === undefined && query.maxLevel === undefined
        ? undefined
        : warriorExists(
            battles,
            notInArray(battleWarriorFilters.originalId, characterIds),
            query.minLevel === undefined
              ? undefined
              : gte(battleWarriorFilters.lvl, query.minLevel),
            query.maxLevel === undefined
              ? undefined
              : lte(battleWarriorFilters.lvl, query.maxLevel),
          ),
      eq(battles.hasFlee, false),
      or(eq(user.team, battles.winningTeam), eq(user.team, battles.losingTeam)),
    );

    const [totals] = yield* db
      .select({
        totalBattles: count(),
        wins: sql<number>`count(*) filter (where ${eq(user.team, battles.winningTeam)})`.mapWith(
          Number,
        ),
        totalPH: total(user.ph),
        totalRatingDelta: total(battles.ratingDelta),
        totalTurns: total(battleWarriors.turns),
        totalDuration: total(battles.duration),
        totalDamage: total(battleWarriors.damageDealtAfterDefensive),
        totalControlTaken: total(battleWarriors.turnsLost),
      })
      .from(battles)
      .innerJoinLateral(user, sql`true`)
      .innerJoin(battleWarriors, participant)
      .where(conditions);

    if (!totals)
      return yield* Effect.die(new Error("Missing combat profile aggregate"));

    const {
      totalBattles,
      wins,
      totalPH,
      totalRatingDelta,
      totalTurns,
      totalDuration,
      totalDamage,
      totalControlTaken,
    } = totals;

    const winRate = totalBattles > 0 ? (wins / totalBattles) * 100 : 0;
    const avgTurns = totalBattles > 0 ? totalTurns / totalBattles : 0;
    const avgDuration = totalBattles > 0 ? totalDuration / totalBattles : 0;
    const damagePerTurn = totalTurns > 0 ? totalDamage / totalTurns : 0;

    const controlRate =
      totalTurns > 0 ? (totalControlTaken / totalTurns) * 100 : 0;

    return {
      summary: {
        totalBattles,
        wins,
        losses: totalBattles - wins,
        winRate: roundMetric(winRate),
        totalPH,
        totalRatingDelta,
        avgTurns: roundMetric(avgTurns),
        avgDuration: Math.round(avgDuration),
        damagePerTurn: roundMetric(damagePerTurn),
        controlRate: roundMetric(controlRate),
      },
    };
  });

  const getBattleRecords = Effect.fnUntraced(function* (
    userId: string,
    query: BattleStatisticsQuery,
    characterIds: string[],
  ): Effect.fn.Return<BattleRecords, unknown> {
    const { user, opponent, where } = source(userId, query, characterIds, {
      hasFlee: false,
    });

    const isWin = sql<boolean>`${user.team} = ${battles.winningTeam}`;

    const ranked = db
      .select({
        id: battles.id,
        duration: battles.duration,
        isWin: isWin.as("is_win"),
        oppositeResults:
          sql<number>`row_number() over (order by ${battles.id} desc) - row_number() over (partition by ${isWin} order by ${battles.id} desc)`.as(
            "opposite_results",
          ),
      })
      .from(battles)
      .innerJoinLateral(user, sql`true`)
      .leftJoinLateral(opponent, sql`true`)
      .where(where)
      .as("ranked_battles");

    const runs = db
      .select({
        id: ranked.id,
        duration: ranked.duration,
        isWin: ranked.isWin,
        oppositeResults: ranked.oppositeResults,
        length:
          sql<number>`count(*) over (partition by ${ranked.isWin}, ${ranked.oppositeResults})`.as(
            "run_length",
          ),
      })
      .from(ranked)
      .as("battle_runs");

    const [row] = yield* db
      .select({
        currentWin: sql<
          boolean | null
        >`bool_or(${runs.isWin}) filter (where ${runs.oppositeResults} = 0)`,
        currentCount:
          sql<number>`count(*) filter (where ${runs.oppositeResults} = 0)`.mapWith(
            Number,
          ),
        wins: sql<number>`coalesce(max(${runs.length}) filter (where ${runs.isWin}), 0)`.mapWith(
          Number,
        ),
        losses:
          sql<number>`coalesce(max(${runs.length}) filter (where not ${runs.isWin}), 0)`.mapWith(
            Number,
          ),
        avgWinDuration:
          sql<number>`coalesce(avg(${runs.duration}) filter (where ${runs.isWin}), 0)`.mapWith(
            Number,
          ),
        avgLossDuration:
          sql<number>`coalesce(avg(${runs.duration}) filter (where not ${runs.isWin}), 0)`.mapWith(
            Number,
          ),
        shortest: min(runs.duration),
        longest: max(runs.duration),
        firstId: sql<string>`(array_agg(${runs.id} order by ${runs.duration}, ${runs.id}))[1]`,
        lastId: sql<string>`(array_agg(${runs.id} order by ${desc(runs.duration)}, ${desc(runs.id)}))[1]`,
      })
      .from(runs);

    if (!row || row.currentWin === null) return emptyBattleRecords();

    return {
      streak: {
        current: {
          type: row.currentWin ? "wins" : "losses",
          count: row.currentCount,
        },
        longest: { wins: row.wins, losses: row.losses },
      },
      duration: {
        avgWinDuration: Math.round(row.avgWinDuration),
        avgLossDuration: Math.round(row.avgLossDuration),
        fastest:
          row.shortest === null
            ? null
            : { duration: row.shortest, battleId: row.firstId },
        longest:
          row.longest === null
            ? null
            : { duration: row.longest, battleId: row.lastId },
      },
    };
  });

  const day =
    sql<string>`to_char(${battles.createdAt} at time zone ${MARGONEM_TIME_ZONE}, 'YYYY-MM-DD')`.as(
      "battle_day",
    );

  const valuesByBattle = (column: SQLWrapper) =>
    sql<number[]>`array_agg(${column} order by ${battles.id})`;

  const getPhGrowth = (
    userId: string,
    query: BattleStatisticsQuery,
    characterIds: string[],
  ) => {
    const { user, opponent, where } = source(userId, query, characterIds, {
      ph: true,
    });

    return db
      .select({ date: day, ph: valuesByBattle(user.ph) })
      .from(battles)
      .innerJoinLateral(user, sql`true`)
      .leftJoinLateral(opponent, sql`true`)
      .where(where)
      .groupBy(({ date }) => date)
      .orderBy(({ date }) => date);
  };

  const getRatingGrowth = (
    userId: string,
    query: BattleStatisticsQuery,
    characterIds: string[],
  ) => {
    const { user, opponent, where } = source(userId, query, characterIds);

    return db
      .select({
        date: day,
        ratings: valuesByBattle(battles.rating),
        deltas: valuesByBattle(battles.ratingDelta),
      })
      .from(battles)
      .innerJoinLateral(user, sql`true`)
      .leftJoinLateral(opponent, sql`true`)
      .where(
        and(where, isNotNull(battles.rating), isNotNull(battles.ratingDelta)),
      )
      .groupBy(({ date }) => date)
      .orderBy(({ date }) => date);
  };

  const warriorSnapshot = (
    battleId: SQLWrapper,
    originalId: SQLWrapper | string,
    name: string,
  ) =>
    db
      .select(warriorSnapshotColumns)
      .from(battleWarriors)
      .where(
        and(
          eq(battleWarriors.battleId, battleId),
          eq(battleWarriors.originalId, originalId),
        ),
      )
      .offset(0)
      .as(name);

  const getHeadToHead = Effect.fnUntraced(function* (
    userId: string,
    query: BattleStatisticsQuery,
    characterIds: string[],
  ) {
    const { user, opponent, where } = source(userId, query, characterIds, {
      hasFlee: false,
    });

    const partition = sql`partition by ${opponent.originalId}`;

    const ranked = db
      .select({
        opponentId: sql<string>`${opponent.originalId}`.as("opponent_id"),
        lastBattleId: sql<string>`${battles.id}`.as("last_battle_id"),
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
        totalRatingDelta: sql<
          number | null
        >`sum(${battles.ratingDelta}) filter (where ${battles.matchmaking}) over (${partition})`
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

    const latestOpponent = warriorSnapshot(
      latest.lastBattleId,
      latest.opponentId,
      "latest_opponent",
    );

    const rows = yield* db
      .select({
        opponentId: latest.opponentId,
        opponentName: latestOpponent.name,
        opponentIcon: latestOpponent.icon,
        opponentProf: latestOpponent.prof,
        opponentLvl: latestOpponent.lvl,
        lastBattleDate: latest.lastBattleDate,
        wins: latest.wins,
        losses: latest.losses,
        totalRatingDelta: latest.totalRatingDelta,
        battlesWithRating: latest.battlesWithRating,
        lastBattleResult: latest.lastBattleResult,
      })
      .from(latest)
      .innerJoinLateral(latestOpponent, sql`true`)
      .orderBy(desc(latest.lastBattleDate));

    return rows.map<HeadToHeadRecord>(
      ({ battlesWithRating, totalRatingDelta, ...row }) => ({
        ...row,
        totalBattles: row.wins + row.losses,
        winRate:
          row.wins + row.losses > 0
            ? (row.wins / (row.wins + row.losses)) * 100
            : 0,
        lastBattleDate: row.lastBattleDate.toISOString(),
        ...(query.matchmaking
          ? ratingSummary(totalRatingDelta ?? 0, battlesWithRating)
          : totalRatingDelta === null
            ? {}
            : { totalRatingDelta }),
      }),
    );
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
        startedAt: sql<Date>`${min(grouped.createdAt)}`.mapWith(
          battles.createdAt,
        ),
        endedAt: sql<Date>`${max(grouped.createdAt)}`.mapWith(
          battles.createdAt,
        ),
        totalBattles: count(),
        wins: sql<number>`count(*) filter (where ${grouped.isWin})`.mapWith(
          Number,
        ),
        losses: sql<number>`count(*) filter (where ${grouped.isLoss})`.mapWith(
          Number,
        ),
        totalRatingDelta:
          sql<number>`coalesce(sum(${grouped.ratingDelta}), 0)`.mapWith(Number),
        peakRating: max(grouped.rating),
        totalPointsGained: sum(grouped.pointsGained).mapWith((value) =>
          value === null ? null : Number(value),
        ),
      })
      .from(grouped)
      .groupBy(grouped.season)
      .orderBy(desc(min(grouped.createdAt)));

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

  const getPlayerVsPlayerPage = Effect.fnUntraced(function* (
    userId: string,
    query: PlayerVsPlayerQuery,
    characterIds: string[],
  ) {
    const { user, opponent, where } = source(userId, query, characterIds, {
      opponentId: query.opponentId,
      excludeBattleId: query.excludeBattleId,
    });

    const offset = paging.decodeCursor(query.cursor);
    const size = Math.min(query.size, Number.MAX_SAFE_INTEGER - 1);

    const selectedOpponent = warriorSnapshot(
      opponent.battleId,
      opponent.originalId,
      "selected_opponent",
    );

    const selectedUser = warriorSnapshot(
      opponent.battleId,
      user.originalId,
      "selected_user",
    );

    const rows = !Number.isSafeInteger(offset)
      ? []
      : yield* db
          .select({
            total: query.includeTotal
              ? sql<number>`count(*) over ()`.mapWith(Number)
              : sql<null>`null`,
            battleId: battles.id,
            createdAt: battles.createdAt,
            duration: battles.duration,
            winner: battles.winner,
            hasFlee: battles.hasFlee,
            matchmaking: battles.matchmaking,
            ratingDelta: battles.ratingDelta,
            userRating: battles.rating,
            opponentRating: battles.opponentRating,
            userWarrior: getColumns(selectedUser),
            opponentWarrior: getColumns(selectedOpponent),
          })
          .from(battles)
          .innerJoinLateral(user, sql`true`)
          .innerJoinLateral(opponent, sql`true`)
          .where(where)
          .innerJoinLateral(selectedOpponent, sql`true`)
          .innerJoinLateral(selectedUser, sql`true`)
          .orderBy(desc(battles.id))
          .limit(query.includeTotal ? size : size + 1)
          .offset(offset);

    let total = rows[0]?.total ?? offset + rows.length;

    if (query.includeTotal && offset > 0 && !rows.length) {
      const [countRow] = yield* db
        .select({ total: count() })
        .from(battles)
        .innerJoinLateral(user, sql`true`)
        .innerJoinLateral(opponent, sql`true`)
        .where(where);

      total = countRow?.total ?? 0;
    }

    return {
      battles: rows.slice(0, size).map(({ total: _total, ...row }) => ({
        ...row,
        createdAt: row.createdAt.toISOString(),
      })),
      pagination: paging.getPage(total, query).pagination,
    };
  });

  const getDuels = (
    userId: string,
    range: Required<Pick<BattleStatisticsQuery, "startDate" | "endDate">>,
    characterIds: string[],
    withoutWorld: string,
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
        world: battles.world,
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
      .where(and(where, ne(battles.world, withoutWorld)))
      .orderBy(asc(battles.id));
  };

  return {
    getCombatProfile,
    getDuels,
    getBattleRecords,
    getPhGrowth,
    getRatingGrowth,
    getHeadToHead,
    getSeasons,
    getPlayerVsPlayerPage,
  };
};

export type BattleAnalyticsRead = ReturnType<typeof makeBattleAnalyticsRead>;
