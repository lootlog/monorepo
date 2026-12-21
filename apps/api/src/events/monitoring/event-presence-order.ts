import { and, desc, eq, gte, inArray, isNull, or } from "drizzle-orm";
import { Effect } from "effect";
import type { ApiDatabase } from "#src/database/drizzle/database";
import { eventPresenceLogTable } from "#src/database/drizzle/event.schema";
import type { PresenceCoverageScope } from "@lootlog/protocol/rabbit/events";

type Database = typeof ApiDatabase.Service;

type Scope = typeof PresenceCoverageScope.Type;

type Log = typeof eventPresenceLogTable.$inferSelect;

export const DISCONNECT_GRACE_MS = 15000;

export const recentMapPresence = (
  database: Database,
  mapIds: string[],
  memberId: number,
  changedAt: Date,
  scope?: Scope,
) =>
  database
    .select()
    .from(eventPresenceLogTable)
    .where(
      and(
        inArray(eventPresenceLogTable.mapId, mapIds),
        or(
          isNull(eventPresenceLogTable.endedAt),
          scope
            ? and(
                eq(eventPresenceLogTable.memberId, memberId),
                or(
                  and(
                    eq(eventPresenceLogTable.sessionId, scope.sessionId),
                    gte(eventPresenceLogTable.endedAt, changedAt),
                  ),
                  and(
                    eq(eventPresenceLogTable.characterId, scope.characterId),
                    gte(
                      eventPresenceLogTable.endedAt,
                      new Date(changedAt.getTime() - DISCONNECT_GRACE_MS),
                    ),
                  ),
                ),
              )
            : undefined,
        ),
      ),
    )
    .orderBy(desc(eventPresenceLogTable.startedAt));

export const reconcileDeparture = Effect.fnUntraced(function* (
  database: Database,
  scope: Scope,
  mapId: string,
  memberId: number,
  at: Date,
  present: boolean,
  eligible: boolean,
  isAfk: boolean,
  latest?: Log,
) {
  if (!latest) {
    yield* database
      .insert(eventPresenceLogTable)
      .values({
        id: Bun.randomUUIDv7(),
        mapId,
        memberId,
        sessionId: scope.sessionId,
        characterId: scope.characterId,
        characterLevel: scope.characterLevel,
        isAfk: true,
        eligible: false,
        startedAt: at,
        endedAt: at,
        disconnected: scope.disconnected === true,
      })
      .onConflictDoNothing();

    return;
  }

  if (
    !present ||
    latest.characterId !== scope.characterId ||
    latest.endedAt?.getTime() !== latest.startedAt.getTime() ||
    latest.startedAt <= at
  )
    return;
  yield* database
    .update(eventPresenceLogTable)
    .set({
      startedAt: at,
      eligible,
      isAfk,
      characterLevel: scope.characterLevel,
    })
    .where(
      and(
        eq(eventPresenceLogTable.id, latest.id),
        eq(eventPresenceLogTable.startedAt, latest.endedAt),
      ),
    );
});
