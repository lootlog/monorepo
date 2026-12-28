import { timerTable } from "#src/database/drizzle/timer.schema";
import { heroTimerCondition } from "#src/timers/timer-query";
import { and, desc, eq, gt, isNull, ne, sql } from "drizzle-orm";
import type { MessagingError } from "@lootlog/messaging";
import { Clock, Effect } from "effect";
import {
  HERO_RUN_LATE_FIND_MS,
  HERO_RUN_REPEAT_MS,
  isHeroRunIdle,
} from "@lootlog/domain/hero-runs";
import { getHeroSightingKey } from "@lootlog/domain/hero-sightings";
import {
  InvalidRequestError,
  PermissionDeniedError,
  ResourceConflictError,
} from "@lootlog/protocol/http/errors";
import { HeroRunOutcome } from "@lootlog/schema/hero-runs";
import type {
  FinishHeroRunRequest,
  HeroRunResponse,
  StartHeroRunRequest,
} from "#src/contracts/hero-runs/schemas";
import type { ApiDatabase } from "#src/database/drizzle/database";
import {
  heroRunMemberTable,
  heroRunTable,
  heroRunVisitTable,
} from "#src/database/drizzle/hero-run.schema";
import {
  worldMapSpawnNames,
  worldMapTable,
} from "#src/database/drizzle/world-map.schema";
import {
  HeroSightingsNotFound,
  toHeroSightingsDataFailure,
} from "#src/hero-sightings/hero-sighting-errors";
import { canRead, guildReader } from "#src/hero-sightings/hero-sighting-reader";
import type { HeroSightingsGuildAccess } from "#src/hero-sightings/hero-sightings-data";
import {
  heroRunScopeCondition,
  type HeroRunScope,
  loadHeroRuns,
  requireHeroCatching,
} from "./hero-run-query.js";

type Database = typeof ApiDatabase.Service;

type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

type HeroRun = typeof heroRunTable.$inferSelect;

export interface HeroRunPorts {
  readonly publish: (
    run: HeroRunResponse,
  ) => Effect.Effect<void, MessagingError>;
}

const notFound = () =>
  new HeroSightingsNotFound({ status: 404, code: "HERO_RUN_NOT_FOUND" });

const ended = () => new ResourceConflictError({ code: "HERO_RUN_ENDED" });

const nextRevision = () => ({
  revision: sql`${heroRunTable.revision} + 1`,
});

const isOpen = (run: HeroRun, now: Date) =>
  run.endedAt === null &&
  !isHeroRunIdle(run.lastActivityAt.getTime(), now.getTime());

const findHeroMaps = Effect.fnUntraced(function* (
  database: Pick<Database, "select">,
  heroName: string,
) {
  const rows = yield* database
    .select({ data: worldMapTable.data })
    .from(worldMapTable)
    .where(
      sql`${worldMapSpawnNames(worldMapTable.data)} @> ${JSON.stringify([heroName])}::jsonb`,
    )
    .orderBy(worldMapTable.mapId);

  const found = rows.flatMap(({ data }) => {
    const spawn = data.spawns.find(
      ({ name, kind }) => name === heroName && kind === "HERO",
    );

    return spawn?.pos.length
      ? [{ lvl: spawn.lvl, map: { mapId: data.mapId, name: data.name } }]
      : [];
  });

  return {
    lvl: Math.max(0, ...found.map(({ lvl }) => lvl)),
    maps: found.map(({ map }) => map),
  };
});

const interruptIdleRun = (transaction: Transaction, run: HeroRun, now: Date) =>
  transaction
    .update(heroRunTable)
    .set({
      endedAt: run.lastActivityAt,
      outcome: HeroRunOutcome.INTERRUPTED,
      updatedAt: now,
      ...nextRevision(),
    })
    .where(eq(heroRunTable.id, run.id));

const leaveRun = Effect.fnUntraced(function* (
  transaction: Transaction,
  runId: number,
  memberId: number,
  now: Date,
) {
  yield* transaction
    .update(heroRunMemberTable)
    .set({ leftAt: now })
    .where(
      and(
        eq(heroRunMemberTable.runId, runId),
        eq(heroRunMemberTable.memberId, memberId),
        isNull(heroRunMemberTable.leftAt),
      ),
    );

  const [remaining] = yield* transaction
    .select({ memberId: heroRunMemberTable.memberId })
    .from(heroRunMemberTable)
    .where(
      and(
        eq(heroRunMemberTable.runId, runId),
        isNull(heroRunMemberTable.leftAt),
      ),
    )
    .limit(1);

  yield* transaction
    .update(heroRunTable)
    .set({
      ...(!remaining && {
        endedAt: now,
        outcome: HeroRunOutcome.INTERRUPTED,
      }),
      updatedAt: now,
      ...nextRevision(),
    })
    .where(and(eq(heroRunTable.id, runId), isNull(heroRunTable.endedAt)));
});

const leaveOtherRuns = Effect.fnUntraced(function* (
  transaction: Transaction,
  options: {
    readonly guildId: string;
    readonly world: string;
    readonly memberId: number;
    readonly except: number;
    readonly now: Date;
  },
) {
  const others = yield* transaction
    .select({ id: heroRunTable.id })
    .from(heroRunTable)
    .innerJoin(
      heroRunMemberTable,
      eq(heroRunMemberTable.runId, heroRunTable.id),
    )
    .where(
      and(
        eq(heroRunTable.guildId, options.guildId),
        eq(heroRunTable.world, options.world),
        isNull(heroRunTable.endedAt),
        ne(heroRunTable.id, options.except),
        eq(heroRunMemberTable.memberId, options.memberId),
        isNull(heroRunMemberTable.leftAt),
      ),
    )
    .orderBy(heroRunTable.id)
    .for("update");

  const ids = others.map(({ id }) => id);

  for (const id of ids)
    yield* leaveRun(transaction, id, options.memberId, options.now);

  return ids;
});

const lockLatestRun = Effect.fnUntraced(function* (
  transaction: Pick<Database, "select">,
  scope: HeroRunScope,
) {
  const [run] = yield* transaction
    .select()
    .from(heroRunTable)
    .where(heroRunScopeCondition(scope))
    .orderBy(desc(heroRunTable.id))
    .limit(1)
    .for("update");

  return run;
});

const hasNewRespawn = Effect.fnUntraced(function* (
  transaction: Transaction,
  run: HeroRun,
) {
  const [timer] = yield* transaction
    .select({ id: timerTable.npcId })
    .from(timerTable)
    .where(
      and(
        eq(timerTable.guildId, run.guildId),
        eq(timerTable.world, run.world),
        isNull(timerTable.deletedAt),
        gt(timerTable.updatedAt, run.lastActivityAt),
        heroTimerCondition(),
        eq(
          timerTable.timerKey,
          sql`${timerTable.npcId}::text || ':' || ${run.heroKey}`,
        ),
      ),
    )
    .limit(1);

  return timer !== undefined;
});

const hasVisits = Effect.fnUntraced(function* (
  transaction: Transaction,
  run: HeroRun,
) {
  const [visit] = yield* transaction
    .select({ id: heroRunVisitTable.mapId })
    .from(heroRunVisitTable)
    .where(eq(heroRunVisitTable.runId, run.id))
    .limit(1);

  return !!visit;
});

const closeInactiveMemberships = (transaction: Transaction, run: HeroRun) =>
  transaction
    .update(heroRunMemberTable)
    .set({ leftAt: run.endedAt ?? run.lastActivityAt })
    .where(
      and(
        eq(heroRunMemberTable.runId, run.id),
        isNull(heroRunMemberTable.leftAt),
      ),
    );

const isRecentCompletion = (run: HeroRun, now: Date) =>
  run.endedAt !== null &&
  (run.outcome === HeroRunOutcome.EMPTY ||
    run.outcome === HeroRunOutcome.FOUND) &&
  now.getTime() - run.endedAt.getTime() < HERO_RUN_REPEAT_MS;

const openRun = Effect.fnUntraced(function* (
  transaction: Transaction,
  scope: HeroRunScope,
  access: HeroSightingsGuildAccess,
  hero: Pick<HeroRun, "heroName" | "heroLvl" | "maps">,
  now: Date,
  detection: StartHeroRunRequest["detection"],
) {
  if (detection)
    yield* transaction.execute(
      sql`SELECT pg_advisory_xact_lock(hashtext(${`hero-run:${scope.guildId}:${scope.world}:${scope.heroKey}`}))`,
    );

  const current = yield* lockLatestRun(transaction, scope);

  const recentCompletion =
    detection && current && isRecentCompletion(current, now);

  if (
    current &&
    (current.endedAt === null ||
      current.outcome === HeroRunOutcome.INTERRUPTED ||
      recentCompletion)
  ) {
    if (!canRead(guildReader(access), { hero: { lvl: current.heroLvl } }))
      return yield* notFound();

    if (!(yield* hasNewRespawn(transaction, current))) {
      if (
        recentCompletion ||
        isOpen(current, now) ||
        (yield* hasVisits(transaction, current))
      )
        return current;
    }

    if (current.endedAt === null)
      yield* interruptIdleRun(transaction, current, now);
  }

  if (detection && new Set(detection.mapIds).size !== 2)
    return yield* new InvalidRequestError({
      code: "HERO_RUN_TWO_MAPS_REQUIRED",
    });

  const [inserted] = yield* transaction
    .insert(heroRunTable)
    .values({
      ...scope,
      ...hero,
      startedAt: now,
      lastActivityAt: now,
      updatedAt: now,
    })
    .onConflictDoNothing()
    .returning();

  if (inserted) return inserted;
  const concurrent = yield* lockLatestRun(transaction, scope);

  if (!concurrent || concurrent.endedAt !== null) return yield* ended();

  if (!canRead(guildReader(access), { hero: { lvl: concurrent.heroLvl } }))
    return yield* notFound();

  return concurrent;
});

const isRepeatedLap = Effect.fnUntraced(function* (
  transaction: Transaction,
  run: HeroRun,
) {
  const [previous] = yield* transaction
    .select({ id: heroRunTable.id })
    .from(heroRunTable)
    .where(
      and(
        heroRunScopeCondition(run),
        ne(heroRunTable.id, run.id),
        eq(heroRunTable.outcome, HeroRunOutcome.EMPTY),
        gt(
          heroRunTable.endedAt,
          new Date(run.startedAt.getTime() - HERO_RUN_REPEAT_MS),
        ),
      ),
    )
    .limit(1);

  return previous !== undefined;
});

const lockVisibleRun = Effect.fnUntraced(function* (
  transaction: Transaction,
  access: HeroSightingsGuildAccess,
  runId: number,
) {
  const [run] = yield* transaction
    .select()
    .from(heroRunTable)
    .where(
      and(
        eq(heroRunTable.id, runId),
        eq(heroRunTable.guildId, access.guild.id),
      ),
    )
    .limit(1)
    .for("update");

  if (!run || !canRead(guildReader(access), { hero: { lvl: run.heroLvl } }))
    return yield* notFound();

  const [participation] = yield* transaction
    .select({ leftAt: heroRunMemberTable.leftAt })
    .from(heroRunMemberTable)
    .where(
      and(
        eq(heroRunMemberTable.runId, runId),
        eq(heroRunMemberTable.memberId, access.member.id),
      ),
    )
    .limit(1);

  if (!participation || participation.leftAt !== null)
    return yield* new ResourceConflictError({ code: "HERO_RUN_NOT_JOINED" });

  return run;
});

const validateRunMaps = (run: HeroRun, mapIds: readonly number[]) =>
  mapIds.every((id) => run.maps.some((map) => map.mapId === id))
    ? Effect.void
    : Effect.fail(new InvalidRequestError({ code: "HERO_RUN_OTHER_MAP" }));

const insertVisits = Effect.fnUntraced(function* (
  transaction: Transaction,
  run: HeroRun,
  visit: {
    readonly mapIds: readonly number[];
    readonly memberId: number;
    readonly at: Date;
  },
) {
  const inserted = yield* transaction
    .insert(heroRunVisitTable)
    .values(
      visit.mapIds.map((mapId) => ({
        runId: run.id,
        mapId,
        memberId: visit.memberId,
        visitedAt: visit.at,
      })),
    )
    .onConflictDoNothing()
    .returning({ mapId: heroRunVisitTable.mapId });

  return inserted.length;
});

const applyVisits = Effect.fnUntraced(function* (
  transaction: Transaction,
  run: HeroRun,
  visit: {
    readonly memberId: number;
    readonly at: Date;
    readonly count: number;
  },
) {
  yield* transaction
    .update(heroRunMemberTable)
    .set({
      visitedMaps: sql`${heroRunMemberTable.visitedMaps} + ${visit.count}`,
    })
    .where(
      and(
        eq(heroRunMemberTable.runId, run.id),
        eq(heroRunMemberTable.memberId, visit.memberId),
      ),
    );

  const visited = yield* transaction.$count(
    heroRunVisitTable,
    eq(heroRunVisitTable.runId, run.id),
  );

  const completed = visited === run.maps.length;

  yield* transaction
    .update(heroRunTable)
    .set({
      lastActivityAt: visit.at,
      ...(completed
        ? {
            endedAt: visit.at,
            outcome: HeroRunOutcome.EMPTY,
            scored: !(yield* isRepeatedLap(transaction, run)),
          }
        : { endedAt: null, outcome: null }),
      updatedAt: visit.at,
      ...nextRevision(),
    })
    .where(eq(heroRunTable.id, run.id));
});

const acceptsFind = (run: HeroRun, now: Date) =>
  isOpen(run, now) ||
  (run.outcome === HeroRunOutcome.EMPTY &&
    run.endedAt !== null &&
    now.getTime() - run.endedAt.getTime() < HERO_RUN_LATE_FIND_MS);

export const makeHeroRunWrites = (database: Database, ports: HeroRunPorts) => {
  const publishChanged = Effect.fnUntraced(function* (
    runId: number,
    otherIds: ReadonlyArray<number> = [],
  ) {
    const runs = yield* loadHeroRuns(database, [...otherIds, runId]);

    yield* Effect.forEach(runs, ports.publish, { discard: true });
    const current = runs.find(({ id }) => id === runId);

    if (!current) return yield* notFound();

    return current;
  });

  const start = Effect.fn("startHeroRunData")(function* (
    access: HeroSightingsGuildAccess,
    payload: StartHeroRunRequest,
  ) {
    const { detection } = payload;

    if (detection) yield* requireHeroCatching(database, access, detection);

    const { lvl, maps } = yield* findHeroMaps(database, payload.heroName);

    if (maps.length === 0)
      return yield* new InvalidRequestError({
        code: "HERO_RUN_MAPS_UNKNOWN",
      });

    if (!canRead(guildReader(access), { hero: { lvl } }))
      return yield* new PermissionDeniedError({
        code: "HERO_SIGHTING_LEVEL_NOT_VISIBLE",
      });

    const now = new Date(yield* Clock.currentTimeMillis);
    const guildId = access.guild.id;
    const memberId = access.member.id;

    const changed = yield* database.transaction((transaction) =>
      Effect.gen(function* () {
        const run = yield* openRun(
          transaction,
          {
            guildId,
            world: payload.world,
            heroKey: getHeroSightingKey(payload.heroName),
          },
          access,
          { heroName: payload.heroName, heroLvl: lvl, maps },
          now,
          detection,
        );

        const runId = run.id;
        let count = 0;

        if (detection) {
          yield* validateRunMaps(run, detection.mapIds);

          if (isRecentCompletion(run, now)) return { runId, left: [] };

          count = yield* insertVisits(transaction, run, {
            mapIds: detection.mapIds,
            memberId,
            at: now,
          });

          if (!count) return { runId, left: [] };
        }

        if (!isOpen(run, now))
          yield* closeInactiveMemberships(transaction, run);

        yield* transaction
          .insert(heroRunMemberTable)
          .values({ runId, memberId, joinedAt: now })
          .onConflictDoUpdate({
            target: [heroRunMemberTable.runId, heroRunMemberTable.memberId],
            set: { leftAt: null },
          });

        if (detection)
          yield* applyVisits(transaction, run, {
            count,
            memberId,
            at: now,
          });
        else
          yield* transaction
            .update(heroRunTable)
            .set({
              endedAt: null,
              outcome: null,
              lastActivityAt: now,
              updatedAt: now,
              ...nextRevision(),
            })
            .where(eq(heroRunTable.id, runId));

        return {
          runId,
          left: yield* leaveOtherRuns(transaction, {
            guildId,
            world: payload.world,
            memberId,
            except: runId,
            now,
          }),
        };
      }),
    );

    return yield* publishChanged(changed.runId, changed.left);
  });

  const visit = Effect.fn("visitHeroRunMapData")(function* (
    access: HeroSightingsGuildAccess,
    runId: number,
    mapId: number,
  ) {
    const now = new Date(yield* Clock.currentTimeMillis);

    yield* database.transaction((transaction) =>
      Effect.gen(function* () {
        const run = yield* lockVisibleRun(transaction, access, runId);

        yield* validateRunMaps(run, [mapId]);

        if (!isOpen(run, now)) return yield* ended();

        const visit = { memberId: access.member.id, at: now };

        const count = yield* insertVisits(transaction, run, {
          ...visit,
          mapIds: [mapId],
        });

        if (count) yield* applyVisits(transaction, run, { ...visit, count });
      }),
    );

    return yield* publishChanged(runId);
  });

  const finish = Effect.fn("finishHeroRunData")(function* (
    access: HeroSightingsGuildAccess,
    runId: number,
    outcome: FinishHeroRunRequest["outcome"],
  ) {
    const now = new Date(yield* Clock.currentTimeMillis);

    yield* database.transaction((transaction) =>
      Effect.gen(function* () {
        const run = yield* lockVisibleRun(transaction, access, runId);

        if (outcome === HeroRunOutcome.INTERRUPTED) {
          if (run.endedAt === null)
            yield* leaveRun(transaction, runId, access.member.id, now);

          return;
        }

        if (run.outcome === HeroRunOutcome.FOUND) return;

        if (!acceptsFind(run, now)) return yield* ended();

        yield* transaction
          .update(heroRunTable)
          .set({
            endedAt: now,
            lastActivityAt: now,
            outcome: HeroRunOutcome.FOUND,
            foundById: access.member.id,
            scored: true,
            updatedAt: now,
            ...nextRevision(),
          })
          .where(eq(heroRunTable.id, runId));
      }),
    );

    return yield* publishChanged(runId);
  });

  return {
    start: (access: HeroSightingsGuildAccess, payload: StartHeroRunRequest) =>
      start(access, payload).pipe(Effect.mapError(toHeroSightingsDataFailure)),
    visit: (access: HeroSightingsGuildAccess, runId: number, mapId: number) =>
      visit(access, runId, mapId).pipe(
        Effect.mapError(toHeroSightingsDataFailure),
      ),
    finish: (
      access: HeroSightingsGuildAccess,
      runId: number,
      outcome: FinishHeroRunRequest["outcome"],
    ) =>
      finish(access, runId, outcome).pipe(
        Effect.mapError(toHeroSightingsDataFailure),
      ),
  };
};

export const closeKilledHeroRun = Effect.fnUntraced(function* (
  transaction: Pick<Database, "select" | "update">,
  options: {
    readonly guildId: string;
    readonly world: string;
    readonly heroName: string;
    readonly killedAt: Date;
  },
) {
  const current = yield* lockLatestRun(transaction, {
    guildId: options.guildId,
    world: options.world,
    heroKey: getHeroSightingKey(options.heroName),
  });

  if (
    !current ||
    (current.endedAt !== null && current.outcome !== HeroRunOutcome.INTERRUPTED)
  )
    return [];

  const closed = yield* transaction
    .update(heroRunTable)
    .set({
      endedAt: options.killedAt,
      outcome: HeroRunOutcome.KILLED,
      updatedAt: options.killedAt,
      ...nextRevision(),
    })
    .where(eq(heroRunTable.id, current.id))
    .returning({ id: heroRunTable.id });

  return closed.map(({ id }) => id);
});
