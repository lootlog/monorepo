import { activeEventHeroCondition } from "#src/events/event-scope-query";
import { eq } from "drizzle-orm";
import type { ApiDatabaseValue } from "#src/database/drizzle/database";
import {
  eventHeroNpcTable,
  eventTable,
} from "#src/database/drizzle/event.schema";

export const makeActiveEventHeroStore = (database: ApiDatabaseValue) => ({
  findActiveHeroes(guildId: string, world: string, referenceTime: Date) {
    return database
      .select({ eventHero: eventHeroNpcTable, event: eventTable })
      .from(eventHeroNpcTable)
      .innerJoin(eventTable, eq(eventTable.id, eventHeroNpcTable.eventId))
      .where(activeEventHeroCondition(guildId, world, referenceTime));
  },
});

export type ActiveEventHeroStore = ReturnType<typeof makeActiveEventHeroStore>;
