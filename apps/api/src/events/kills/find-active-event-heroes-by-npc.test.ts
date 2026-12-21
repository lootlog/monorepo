import { afterEach, beforeEach, expect, it, setSystemTime } from "bun:test";
import { createDatabaseBoundary } from "../../../test/database-fixtures.js";
import { createGuildFixture } from "../../../test/organization-fixtures.js";
import {
  eventHeroNpcTable,
  eventTable,
} from "#src/database/drizzle/event.schema";
import { guildTable } from "#src/database/drizzle/organization.schema";
import { makeActiveEventHeroStore } from "./active-event-hero.repository.js";
import { findActiveEventHeroesByNpc } from "./find-active-event-heroes-by-npc.js";

const fixedNow = new Date("2026-12-01T12:00:00.000Z");

beforeEach(() => setSystemTime(fixedNow));

afterEach(() => setSystemTime());

it("credits a kill to a hero typed with the NPC's spelling before a Margonem rename", async () => {
  const boundary = await createDatabaseBoundary();

  try {
    const database = boundary.database;
    const now = new Date(fixedNow);

    await boundary.run(
      database.insert(guildTable).values(createGuildFixture()),
    );
    await boundary.run(
      database.insert(eventTable).values({
        id: "halloween",
        guildId: "guild-1",
        name: "Halloween",
        world: "Aldous",
        startsAt: new Date(now.getTime() - 60_000),
        updatedAt: now,
      }),
    );
    await boundary.run(
      database.insert(eventHeroNpcTable).values([
        { id: "doppelganger", eventId: "halloween", npcName: "Doppelgänger" },
        { id: "drude", eventId: "halloween", npcName: "Drude" },
        {
          id: "other-npc",
          eventId: "halloween",
          npcId: 415999,
          npcName: "Doppelganger",
        },
      ]),
    );

    const matches = await boundary.run(
      findActiveEventHeroesByNpc(
        makeActiveEventHeroStore(database),
        "guild-1",
        "Aldous",
        415782,
        "Doppelganger",
      ),
    );

    expect(matches.map(({ eventHero }) => eventHero.id)).toEqual([
      "doppelganger",
    ]);
  } finally {
    await boundary.dispose();
  }
});
