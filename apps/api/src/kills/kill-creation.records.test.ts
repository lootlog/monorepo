import {
  userKillBucketTable,
  userKillTotalTable,
  memberKillBucketTable,
  memberKillTotalTable,
  guildKillActivityTable,
  guildKillBucketTable,
  guildKillTotalTable,
} from "#src/database/drizzle/kill-statistics.schema";
import { createDatabaseBoundary } from "../../test/database-fixtures.js";
import { Effect } from "effect";
import { expect, it } from "bun:test";
import { makeKillCreation, type KillCreationCache } from "./kill-creation.js";
import { payload, seedKillAuthor } from "./kill-creation.fixtures.js";

const cache: KillCreationCache = {
  invalidateScopes: () => Effect.succeed(0),
  deleteIfValue: () => Effect.succeed(0),
  setNx: () => Effect.succeed(true),
  setNxGet: () => Effect.succeed(null),
};

it("stores the relative NPC icon when a sender reports its CDN URL", async () => {
  const boundary = await createDatabaseBoundary();

  try {
    const database = boundary.database;
    await boundary.run(seedKillAuthor(database));

    await boundary.run(
      makeKillCreation(database, cache)("discord-1", {
        ...payload,
        npc: {
          ...payload.npc,
          icon: "https://micc.garmory-cdn.cloud/obrazki/npc/her/mushita.gif",
        },
      }),
    );

    for (const table of [
      userKillTotalTable,
      userKillBucketTable,
      memberKillTotalTable,
      memberKillBucketTable,
      guildKillTotalTable,
      guildKillBucketTable,
    ]) {
      expect(
        (await boundary.run(database.select().from(table))).map(
          ({ npcIcon }) => npcIcon,
        ),
      ).toEqual(["her/mushita.gif"]);
    }
  } finally {
    await boundary.dispose();
  }
});

it("journals an event hero kill in the Organization activity feed", async () => {
  const boundary = await createDatabaseBoundary();

  try {
    const database = boundary.database;
    await boundary.run(seedKillAuthor(database));

    await boundary.run(
      makeKillCreation(database, cache)("discord-1", {
        ...payload,
        npc: { ...payload.npc, icon: "hev/mushita.gif" },
      }),
    );

    expect(
      (await boundary.run(database.select().from(guildKillActivityTable))).map(
        ({ guildId, npcType }) => ({ guildId, npcType }),
      ),
    ).toEqual([{ guildId: "123", npcType: "EVENT_HERO" }]);
  } finally {
    await boundary.dispose();
  }
});
