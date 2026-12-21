import type { ApiDatabase } from "#src/database/drizzle/database";
import { userCharactersLootlogSettingsTable } from "#src/database/drizzle/user.schema";
import { and, eq } from "drizzle-orm";
import { Effect } from "effect";

export const characterCatchingGuildsQuery = (
  database: typeof ApiDatabase.Service,
  discordId: string,
  character: { accountId: string; characterId: string },
) =>
  database
    .select({
      catchingGuildIds: userCharactersLootlogSettingsTable.catchingGuildIds,
    })
    .from(userCharactersLootlogSettingsTable)
    .where(
      and(
        eq(userCharactersLootlogSettingsTable.userId, discordId),
        eq(userCharactersLootlogSettingsTable.accountId, character.accountId),
        eq(
          userCharactersLootlogSettingsTable.characterId,
          character.characterId,
        ),
      ),
    );

export const selectCharacterCatchingGuildIds = (
  database: typeof ApiDatabase.Service,
  discordId: string,
  character: { accountId: string; characterId: string },
) =>
  characterCatchingGuildsQuery(database, discordId, character).pipe(
    Effect.map((rows) => rows[0]?.catchingGuildIds ?? []),
  );
