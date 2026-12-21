import { and, eq, desc, isNull, sql } from "drizzle-orm";
import { eventWindowTable as windows } from "#src/database/drizzle/event.schema";
import { withAdapterSpan } from "@lootlog/instrumentation/operation";
import { Effect } from "effect";
import type { ApiDatabaseValue } from "#src/database/drizzle/database";
import { queryEventHero } from "#src/events/event-scope-query";

export const makeEventRespawnStore = (database: ApiDatabaseValue) => ({
  findWindow: (heroId: string) =>
    database
      .select()
      .from(windows)
      .where(eq(windows.heroNpcId, heroId))
      .orderBy(
        desc(sql`${and(isNull(windows.closedAt), isNull(windows.outcome))}`),
        desc(windows.openedAt),
      )
      .limit(1)
      .pipe(Effect.map(([row]) => row)),
  findHero(guildId: string, eventId: string, heroId: string) {
    return queryEventHero(database, guildId, eventId, heroId).pipe(
      Effect.map((rows) => {
        const row = rows[0];

        return row ? { ...row.hero, event: row.event } : null;
      }),
      withAdapterSpan("events.respawn.findHero", "events.respawn.drizzle"),
    );
  },
});

export type EventRespawnStore = ReturnType<typeof makeEventRespawnStore>;
