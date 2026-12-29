import { Effect, Option } from "effect";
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
import type { AutoTimerGuildWritePorts } from "./timer-auto-guild-write.js";

export const singleFlightLocks = (
  onRelease: () => void = () => undefined,
): AutoTimerGuildWritePorts["locks"] => ({
  singleFlight: (_options, read, fill) =>
    read.pipe(
      Effect.flatMap(
        Option.match({ onSome: Effect.succeed, onNone: () => fill }),
      ),
      Effect.ensuring(Effect.sync(onRelease)),
    ),
});

export const seedCatchingMember = (database: typeof ApiDatabase.Service) =>
  Effect.gen(function* () {
    const guild = createGuildFixture();

    const member = createMemberFixture({
      userId: guild.ownerId,
      globalUserId: "user",
    });

    yield* database.insert(guildTable).values(guild);
    yield* database.insert(memberTable).values(member);
    yield* database.insert(userCharactersLootlogSettingsTable).values({
      userId: member.userId,
      accountId: "1",
      characterId: "2",
      catchingGuildIds: [guild.id],
      updatedAt: new Date("2026-12-01T12:00:00.000Z"),
    });

    return { guild, member };
  });
