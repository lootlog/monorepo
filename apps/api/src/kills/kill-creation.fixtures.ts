import { Effect } from "effect";
import {
  createGuildFixture,
  createMemberFixture,
} from "../../test/organization-fixtures.js";
import type { ApiDatabase } from "#src/database/drizzle/database";
import {
  guildTable,
  memberTable,
} from "#src/database/drizzle/organization.schema";
import { userCharactersLootlogSettingsTable } from "#src/database/drizzle/user.schema";
import type { CreateKillRequest } from "#src/contracts/kills/schemas";

export const payload = {
  world: "tempest",
  accountId: "account-1",
  characterId: "character-1",
  npc: { id: 123, name: "Mushita", lvl: 100, wt: 80 },
} satisfies CreateKillRequest;

export const seedKillAuthor = (database: typeof ApiDatabase.Service) =>
  Effect.gen(function* () {
    yield* database
      .insert(guildTable)
      .values(createGuildFixture({ id: "123", ownerId: "discord-1" }));
    yield* database.insert(memberTable).values(
      createMemberFixture({
        id: 1,
        guildId: "123",
        userId: "discord-1",
        globalUserId: "user",
      }),
    );
    yield* database.insert(userCharactersLootlogSettingsTable).values({
      userId: "discord-1",
      accountId: payload.accountId,
      characterId: payload.characterId,
      catchingGuildIds: ["123"],
      updatedAt: new Date("2026-12-01T12:00:00.000Z"),
    });
  });
