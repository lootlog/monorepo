import { expect, it } from "bun:test";
import { Effect } from "effect";
import { eq } from "drizzle-orm";
import { createDatabaseBoundary } from "../../../test/database-fixtures.js";
import { createGuildFixture } from "../../../test/organization-fixtures.js";
import { guildTable } from "#src/database/drizzle/organization.schema";
import { seedWinningFight } from "./event-winning-fight.fixture.js";
import { organizationLootRecordTable } from "#src/database/drizzle/loot.schema";
import { userMargonemAccountTable } from "#src/database/drizzle/user.schema";
import { verifiedParty } from "./event-victory.js";

it("requires a unique visible winning fight, matching Organization, world, runtime NPC and unambiguous account ownership", async () => {
  const { run, database: db, dispose } = await createDatabaseBoundary();

  try {
    await run(
      Effect.gen(function* () {
        const now = new Date("2026-11-02T10:00:00Z");

        const guildId = "guild-1",
          world = "Aldous";

        yield* db.insert(guildTable).values(createGuildFixture());
        yield* seedWinningFight(db, guildId, world, now);
        const proof = () => verifiedParty(db, guildId, world, 88, now);
        expect(yield* proof()).toEqual({
          winners: new Set(["user"]),
          complete: true,
        });
        expect(
          yield* verifiedParty(db, "other", world, 88, now),
        ).toBeUndefined();
        expect(
          yield* verifiedParty(db, guildId, "other", 88, now),
        ).toBeUndefined();
        expect(
          yield* verifiedParty(db, guildId, world, 73, now),
        ).toBeUndefined();
        expect(
          yield* verifiedParty(db, guildId, world, 88, new Date(+now + 16000)),
        ).toBeUndefined();
        yield* db
          .insert(userMargonemAccountTable)
          .values({ accountId: "7", userId: "other", verifiedAt: now });
        expect(yield* proof()).toEqual({ winners: new Set(), complete: false });
        yield* db
          .update(organizationLootRecordTable)
          .set({ archivedAt: now })
          .where(eq(organizationLootRecordTable.lootId, 1));
        expect(yield* proof()).toBeUndefined();
      }),
    );
  } finally {
    await dispose();
  }
});
