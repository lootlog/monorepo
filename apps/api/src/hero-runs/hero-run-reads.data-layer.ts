import {
  and,
  desc,
  eq,
  gte,
  inArray,
  isNotNull,
  isNull,
  lt,
  lte,
  notExists,
  or,
  sql,
} from "drizzle-orm";
import { Clock, Effect } from "effect";
import { eventRankingPeriod } from "@lootlog/domain/event-ranking-period";
import {
  isHeroRunOnBoard,
  HERO_RUN_BOARD_MS,
  HERO_RUN_HISTORY_LIMIT,
  HERO_RUN_IDLE_MS,
} from "@lootlog/domain/hero-runs";
import { getHeroSightingKey } from "@lootlog/domain/hero-sightings";
import { comparePolish } from "@lootlog/domain/locale";
import { HeroRunOutcome } from "@lootlog/schema/hero-runs";
import { Capability } from "@lootlog/schema/permissions";
import type { HeroRunRankingWeek } from "#src/contracts/hero-runs/schemas";
import type { ApiDatabase } from "#src/database/drizzle/database";
import {
  heroRunMemberTable,
  heroRunTable,
} from "#src/database/drizzle/hero-run.schema";
import { memberTable } from "#src/database/drizzle/organization.schema";
import { toHeroSightingsDataFailure } from "#src/hero-sightings/hero-sighting-errors";
import { presentMember } from "#src/hero-sightings/hero-sighting-query";
import { canRead, guildReader } from "#src/hero-sightings/hero-sighting-reader";
import type {
  HeroSightingsGuildAccess,
  HeroSightingsIdentity,
} from "#src/hero-sightings/hero-sightings-data";
import { selectAccessibleGuildRoles } from "#src/members/member-access-query";
import { loadHeroRuns, newerHeroTimers } from "./hero-run-query.js";

type Database = typeof ApiDatabase.Service;

const readBoard = Effect.fnUntraced(function* (
  database: Database,
  guildIds: ReadonlyArray<string>,
  world: string,
) {
  if (guildIds.length === 0) return [];
  const now = yield* Clock.currentTimeMillis;

  const latest = database
    .selectDistinctOn([heroRunTable.guildId, heroRunTable.heroKey], {
      id: heroRunTable.id,
    })
    .from(heroRunTable)
    .where(
      and(
        inArray(heroRunTable.guildId, [...guildIds]),
        eq(heroRunTable.world, world),
      ),
    )
    .orderBy(heroRunTable.guildId, heroRunTable.heroKey, desc(heroRunTable.id));

  const visible = yield* database
    .select({ id: heroRunTable.id })
    .from(heroRunTable)
    .where(
      and(
        inArray(heroRunTable.id, latest),
        notExists(newerHeroTimers(database, heroRunTable)),
        or(
          isNull(heroRunTable.endedAt),
          gte(heroRunTable.endedAt, new Date(now - HERO_RUN_BOARD_MS)),
          eq(heroRunTable.outcome, HeroRunOutcome.INTERRUPTED),
        ),
      ),
    );

  const runs = yield* loadHeroRuns(
    database,
    visible.map(({ id }) => id),
  );

  return runs.filter((run) => isHeroRunOnBoard(run, now));
});

export const makeHeroRunReads = (database: Database) => {
  const getAll = Effect.fn("getAllHeroRunsData")(function* (
    identity: HeroSightingsIdentity,
    world: string,
  ) {
    const guildAccess = yield* selectAccessibleGuildRoles(
      database,
      identity.discordId,
      [Capability.LOOTLOG_HERO_SIGHTINGS_READ],
    );

    const runs = yield* readBoard(database, [...guildAccess.keys()], world);

    return runs.filter((run) => {
      const access = guildAccess.get(run.guildId);

      return access !== undefined && canRead(access, run);
    });
  });

  const getGuildRuns = Effect.fn("getGuildHeroRunsData")(function* (
    access: HeroSightingsGuildAccess,
    world: string,
  ) {
    const runs = yield* readBoard(database, [access.guild.id], world);
    const reader = guildReader(access);

    return runs.filter((run) => canRead(reader, run));
  });

  const getHistory = Effect.fn("getHeroRunHistoryData")(function* (
    access: HeroSightingsGuildAccess,
    world: string,
    hero?: string,
  ) {
    const now = yield* Clock.currentTimeMillis;

    const scope = and(
      eq(heroRunTable.guildId, access.guild.id),
      eq(heroRunTable.world, world),
      hero === undefined
        ? undefined
        : eq(heroRunTable.heroKey, getHeroSightingKey(hero)),
      or(
        isNotNull(heroRunTable.endedAt),
        lte(heroRunTable.lastActivityAt, new Date(now - HERO_RUN_IDLE_MS)),
      ),
    );

    const reader = guildReader(access);

    const levels = yield* database
      .selectDistinct({ lvl: heroRunTable.heroLvl })
      .from(heroRunTable)
      .where(scope);

    const visible = levels.flatMap(({ lvl }) =>
      canRead(reader, { hero: { lvl } }) ? [lvl] : [],
    );

    if (visible.length === 0) return [];

    const rows = yield* database
      .select({ id: heroRunTable.id })
      .from(heroRunTable)
      .where(and(scope, inArray(heroRunTable.heroLvl, visible)))
      .orderBy(
        desc(
          sql`coalesce(${heroRunTable.endedAt}, ${heroRunTable.lastActivityAt})`,
        ),
        desc(heroRunTable.id),
      )
      .limit(HERO_RUN_HISTORY_LIMIT);

    return yield* loadHeroRuns(
      database,
      rows.map(({ id }) => id),
    );
  });

  const getRanking = Effect.fn("getHeroRunRankingData")(function* (
    access: HeroSightingsGuildAccess,
    world: string,
    week: HeroRunRankingWeek = "CURRENT",
  ) {
    const now = yield* Clock.currentTimeMillis;

    const period = eventRankingPeriod(
      "WEEKLY",
      now,
      null,
      week === "PREVIOUS" ? -1 : 0,
    );

    if (!period) return yield* Effect.die("A weekly period has bounds");
    const from = new Date(period.from);
    const to = new Date(period.to);

    const counted = yield* database
      .select({
        member: memberTable,
        lvl: heroRunTable.heroLvl,
        laps: sql<number>`(count(*) filter (where ${heroRunTable.outcome} = ${HeroRunOutcome.EMPTY}))::int`,
        finds: sql<number>`(count(*) filter (where ${heroRunTable.foundById} = ${heroRunMemberTable.memberId}))::int`,
      })
      .from(heroRunTable)
      .innerJoin(
        heroRunMemberTable,
        eq(heroRunMemberTable.runId, heroRunTable.id),
      )
      .innerJoin(memberTable, eq(memberTable.id, heroRunMemberTable.memberId))
      .where(
        and(
          eq(heroRunTable.guildId, access.guild.id),
          eq(heroRunTable.world, world),
          eq(heroRunTable.scored, true),
          gte(heroRunTable.endedAt, from),
          lt(heroRunTable.endedAt, to),
          or(
            sql`${heroRunMemberTable.visitedMaps} > 0`,
            eq(heroRunTable.foundById, heroRunMemberTable.memberId),
          ),
        ),
      )
      .groupBy(memberTable.id, heroRunTable.heroLvl);

    const reader = guildReader(access);

    const visible = counted.filter(({ lvl }) =>
      canRead(reader, { hero: { lvl } }),
    );

    const entries = [...Map.groupBy(visible, ({ member }) => member.id)]
      .flatMap(([, rows]) => {
        const [first] = rows;

        if (!first) return [];
        const laps = rows.reduce((sum, row) => sum + row.laps, 0);
        const finds = rows.reduce((sum, row) => sum + row.finds, 0);

        return laps + finds > 0
          ? [
              {
                member: presentMember(first.member),
                laps,
                finds,
                points: laps + finds,
              },
            ]
          : [];
      })
      .toSorted(
        (left, right) =>
          right.points - left.points ||
          right.finds - left.finds ||
          comparePolish(left.member.displayName, right.member.displayName),
      );

    return { from: from.toISOString(), to: to.toISOString(), entries };
  });

  return {
    getAll: (identity: HeroSightingsIdentity, world: string) =>
      getAll(identity, world).pipe(Effect.mapError(toHeroSightingsDataFailure)),
    getGuildRuns: (access: HeroSightingsGuildAccess, world: string) =>
      getGuildRuns(access, world).pipe(
        Effect.mapError(toHeroSightingsDataFailure),
      ),
    getHistory: (
      access: HeroSightingsGuildAccess,
      world: string,
      hero?: string,
    ) =>
      getHistory(access, world, hero).pipe(
        Effect.mapError(toHeroSightingsDataFailure),
      ),
    getRanking: (
      access: HeroSightingsGuildAccess,
      world: string,
      week?: HeroRunRankingWeek,
    ) =>
      getRanking(access, world, week).pipe(
        Effect.mapError(toHeroSightingsDataFailure),
      ),
  };
};
