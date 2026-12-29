import {
  and,
  asc,
  eq,
  exists,
  gt,
  inArray,
  isNull,
  ne,
  or,
  sql,
} from "drizzle-orm";
import {
  timerHistoryEntryTable,
  timerTable,
} from "#src/database/drizzle/timer.schema";
import { heroTimerCondition } from "#src/timers/timer-query";
import { TimerHistoryAction } from "#src/timers/timers.types";
import { Clock, Effect } from "effect";
import { settleHeroRun } from "@lootlog/domain/hero-runs";
import type { HeroRunResponse } from "#src/contracts/hero-runs/schemas";
import type { ApiDatabase } from "#src/database/drizzle/database";
import {
  heroRunMemberTable,
  heroRunTable,
  heroRunVisitTable,
} from "#src/database/drizzle/hero-run.schema";
import { memberTable } from "#src/database/drizzle/organization.schema";
import { presentMember } from "#src/hero-sightings/hero-sighting-query";
import { PermissionDeniedError } from "@lootlog/protocol/http/errors";
import type { HeroSightingsGuildAccess } from "#src/hero-sightings/hero-sightings-data";
import { selectCharacterCatchingGuildIds } from "#src/members/character-catching-guilds";

export const requireHeroCatching = Effect.fnUntraced(function* (
  database: typeof ApiDatabase.Service,
  access: HeroSightingsGuildAccess,
  character: { accountId: string; characterId: string },
) {
  const catching = yield* selectCharacterCatchingGuildIds(
    database,
    access.discordId,
    character,
  );

  if (!catching.includes(access.guild.id))
    return yield* new PermissionDeniedError({
      code: "NOT_ON_CATCHING_WHITELIST",
    });
});

type QueryDatabase = Pick<typeof ApiDatabase.Service, "select">;

export type HeroRunScope = {
  readonly guildId: string;
  readonly world: string;
  readonly heroKey: string;
};

export const heroRunScopeCondition = (scope: HeroRunScope) =>
  and(
    eq(heroRunTable.guildId, scope.guildId),
    eq(heroRunTable.world, scope.world),
    eq(heroRunTable.heroKey, scope.heroKey),
  );

export const newerHeroTimers = (
  database: QueryDatabase,
  run: typeof heroRunTable | (HeroRunScope & { readonly startedAt: Date }),
) =>
  database
    .select({ id: timerTable.npcId })
    .from(timerTable)
    .where(
      and(
        eq(timerTable.guildId, run.guildId),
        eq(timerTable.world, run.world),
        gt(timerTable.updatedAt, run.startedAt),
        heroTimerCondition(),
        sql`starts_with(${timerTable.timerKey}, ${timerTable.npcId}::text || ':')`,
        eq(
          sql<string>`substr(${timerTable.timerKey}, length(${timerTable.npcId}::text) + 2)`,
          run.heroKey,
        ),
        or(
          isNull(timerTable.deletedAt),
          gt(timerTable.createdAt, run.startedAt),
          exists(
            database
              .select({ id: timerHistoryEntryTable.id })
              .from(timerHistoryEntryTable)
              .where(
                and(
                  eq(timerHistoryEntryTable.guildId, timerTable.guildId),
                  eq(timerHistoryEntryTable.world, timerTable.world),
                  eq(timerHistoryEntryTable.timerKey, timerTable.timerKey),
                  ne(timerHistoryEntryTable.action, TimerHistoryAction.DELETE),
                  gt(timerHistoryEntryTable.createdAt, run.startedAt),
                ),
              ),
          ),
        ),
      ),
    );

export const loadHeroRuns = Effect.fnUntraced(function* (
  database: QueryDatabase,
  ids: ReadonlyArray<number>,
) {
  if (ids.length === 0) return [];

  const [runs, memberRows, visitRows] = yield* Effect.all(
    [
      database
        .select()
        .from(heroRunTable)
        .where(inArray(heroRunTable.id, [...ids])),
      database
        .select({ participation: heroRunMemberTable, member: memberTable })
        .from(heroRunMemberTable)
        .innerJoin(memberTable, eq(memberTable.id, heroRunMemberTable.memberId))
        .where(inArray(heroRunMemberTable.runId, [...ids]))
        .orderBy(asc(heroRunMemberTable.joinedAt), asc(memberTable.id)),
      database
        .select()
        .from(heroRunVisitTable)
        .where(inArray(heroRunVisitTable.runId, [...ids])),
    ],
    { concurrency: "unbounded" },
  );

  const now = yield* Clock.currentTimeMillis;

  const membersByRun = Map.groupBy(
    memberRows,
    ({ participation }) => participation.runId,
  );

  const visitsByRun = Map.groupBy(visitRows, ({ runId }) => runId);

  const byId = new Map(
    runs.map((run) => {
      const visits = new Map(
        visitsByRun.get(run.id)?.map((visit) => [visit.mapId, visit]),
      );

      const response: HeroRunResponse = {
        id: run.id,
        revision: run.revision,
        guildId: run.guildId,
        world: run.world,
        hero: { key: run.heroKey, name: run.heroName, lvl: run.heroLvl },
        maps: run.maps.map(({ mapId, name }) => {
          const visit = visits.get(mapId);

          return {
            mapId,
            name,
            visitedAt: visit?.visitedAt.toISOString() ?? null,
            visitedById: visit?.memberId ?? null,
          };
        }),
        members: (membersByRun.get(run.id) ?? []).map(
          ({ participation, member }) => ({
            member: presentMember(member),
            leftAt: participation.leftAt?.toISOString() ?? null,
          }),
        ),
        startedAt: run.startedAt.toISOString(),
        lastActivityAt: run.lastActivityAt.toISOString(),
        endedAt: run.endedAt?.toISOString() ?? null,
        outcome: run.outcome,
        foundById: run.foundById,
        scored: run.scored,
      };

      return [run.id, settleHeroRun(response, now)];
    }),
  );

  return ids.flatMap((id) => {
    const run = byId.get(id);

    return run ? [run] : [];
  });
});
