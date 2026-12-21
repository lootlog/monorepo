import { findMembershipMaps } from "./event-map-membership.js";
import {
  and,
  exists,
  isNotNull,
  count,
  eq,
  gt,
  gte,
  inArray,
  notExists,
  isNull,
  lt,
  lte,
  or,
  type SQLWrapper,
} from "drizzle-orm";
import { Effect } from "effect";
import type { ApiDatabaseValue } from "#src/database/drizzle/database";
import {
  eventWindowTable,
  eventHeroKillTable,
  eventMapCoverageGapTable,
  eventPresenceLogTable,
  eventRespawnWindowSummaryTable,
} from "#src/database/drizzle/event.schema";
import { memberTable } from "#src/database/drizzle/organization.schema";

const overlapsWindow = (
  startedAt: SQLWrapper,
  endedAt: SQLWrapper,
  windowOpenedAt: Date,
  windowClosedAt: Date,
) =>
  or(
    and(gte(startedAt, windowOpenedAt), lte(startedAt, windowClosedAt)),
    and(
      lt(startedAt, windowOpenedAt),
      or(isNull(endedAt), gt(endedAt, windowOpenedAt)),
    ),
  );

export const makeEventSummaryStore = (database: ApiDatabaseValue) => ({
  findMaps: (heroNpcId: string) => findMembershipMaps(database, heroNpcId),

  findPresenceLogs(
    mapIds: string[],
    windowOpenedAt: Date,
    windowClosedAt: Date,
  ) {
    if (mapIds.length === 0) return Effect.succeed([]);

    return database
      .select({
        log: {
          id: eventPresenceLogTable.id,
          memberId: eventPresenceLogTable.memberId,
          mapId: eventPresenceLogTable.mapId,
          startedAt: eventPresenceLogTable.startedAt,
          endedAt: eventPresenceLogTable.endedAt,
          eligible: eventPresenceLogTable.eligible,
          sessionId: eventPresenceLogTable.sessionId,
          characterId: eventPresenceLogTable.characterId,
          isAfk: eventPresenceLogTable.isAfk,
        },
        member: {
          id: memberTable.id,
          name: memberTable.name,
          avatar: memberTable.avatar,
        },
      })
      .from(eventPresenceLogTable)
      .innerJoin(
        memberTable,
        eq(memberTable.id, eventPresenceLogTable.memberId),
      )
      .where(
        and(
          inArray(eventPresenceLogTable.mapId, mapIds),
          overlapsWindow(
            eventPresenceLogTable.startedAt,
            eventPresenceLogTable.endedAt,
            windowOpenedAt,
            windowClosedAt,
          ),
        ),
      )
      .pipe(
        Effect.map((rows) =>
          rows.map(({ log, member }) => ({ ...log, member })),
        ),
      );
  },

  findGaps(heroNpcId: string, windowOpenedAt: Date, windowClosedAt: Date) {
    return database
      .select()
      .from(eventMapCoverageGapTable)
      .where(
        and(
          eq(eventMapCoverageGapTable.heroNpcId, heroNpcId),
          overlapsWindow(
            eventMapCoverageGapTable.startedAt,
            eventMapCoverageGapTable.endedAt,
            windowOpenedAt,
            windowClosedAt,
          ),
        ),
      );
  },

  saveSummary(options: {
    data: Omit<typeof eventRespawnWindowSummaryTable.$inferInsert, "id"> & {
      id?: string;
    };
    mapIds: string[];
    heroNpcId: string;
    windowOpenedAt: Date;
    windowClosedAt: Date;
  }) {
    return database.transaction((transaction) =>
      Effect.gen(function* () {
        yield* transaction.insert(eventRespawnWindowSummaryTable).values({
          ...options.data,
          id: options.data.id ?? Bun.randomUUIDv7(),
        });

        const compactable = (
          table: typeof eventPresenceLogTable | typeof eventMapCoverageGapTable,
        ) =>
          and(
            or(
              gte(table.endedAt, options.windowOpenedAt),
              exists(
                transaction
                  .select({ id: eventHeroKillTable.id })
                  .from(eventHeroKillTable)
                  .where(
                    and(
                      eq(eventHeroKillTable.heroNpcId, options.heroNpcId),
                      isNotNull(eventHeroKillTable.scoringEvidence),
                      lte(eventHeroKillTable.minSpawnTimeAtKill, table.endedAt),
                    ),
                  ),
              ),
            ),
            lte(table.endedAt, options.windowClosedAt),
            notExists(
              transaction
                .select({ id: eventHeroKillTable.id })
                .from(eventHeroKillTable)
                .where(
                  and(
                    eq(eventHeroKillTable.heroNpcId, options.heroNpcId),
                    isNull(eventHeroKillTable.scoringEvidence),
                    gt(eventHeroKillTable.killedAt, table.startedAt),
                    lt(eventHeroKillTable.minSpawnTimeAtKill, table.endedAt),
                  ),
                ),
            ),
            notExists(
              transaction
                .select({ id: eventWindowTable.id })
                .from(eventWindowTable)
                .where(
                  and(
                    eq(eventWindowTable.heroNpcId, options.heroNpcId),
                    eq(eventWindowTable.outcome, "REVIEW"),
                    isNull(eventWindowTable.closedAt),
                    lt(table.startedAt, eventWindowTable.maxSpawnTime),
                    gt(table.endedAt, eventWindowTable.minSpawnTime),
                  ),
                ),
            ),
          );

        const logRows = transaction.$with("removed_logs").as(
          transaction
            .delete(eventPresenceLogTable)
            .where(
              and(
                inArray(eventPresenceLogTable.mapId, options.mapIds),
                compactable(eventPresenceLogTable),
              ),
            )
            .returning({ id: eventPresenceLogTable.id }),
        );

        const gapRows = transaction.$with("removed_gaps").as(
          transaction
            .delete(eventMapCoverageGapTable)
            .where(
              and(
                eq(eventMapCoverageGapTable.heroNpcId, options.heroNpcId),
                compactable(eventMapCoverageGapTable),
              ),
            )
            .returning({ id: eventMapCoverageGapTable.id }),
        );

        const [logs] = yield* transaction
          .with(logRows)
          .select({ total: count() })
          .from(logRows);

        const [gaps] = yield* transaction
          .with(gapRows)
          .select({ total: count() })
          .from(gapRows);

        return { deletedLogs: logs?.total ?? 0, deletedGaps: gaps?.total ?? 0 };
      }),
    );
  },
});

type EventSummaryQueries = ReturnType<typeof makeEventSummaryStore>;

export type EventSummaryStore = {
  readonly [Method in keyof EventSummaryQueries]: (
    ...args: Parameters<EventSummaryQueries[Method]>
  ) => Effect.Effect<
    Effect.Success<ReturnType<EventSummaryQueries[Method]>>,
    Effect.Error<ReturnType<EventSummaryQueries[Method]>>,
    Effect.Services<ReturnType<EventSummaryQueries[Method]>>
  >;
};
