import type { RabbitMessagingService } from "@lootlog/messaging";
import { Capability } from "@lootlog/schema/permissions";
import { Effect } from "effect";
import type { ApiDatabaseValue } from "#src/database/drizzle/database";
import {
  memberTable,
  memberToRoleTable,
  roleTable,
} from "#src/database/drizzle/organization.schema";
import { userCharactersLootlogSettingsTable } from "#src/database/drizzle/user.schema";
import { worldMapTable } from "#src/database/drizzle/world-map.schema";
import {
  authorizedGuildId,
  caller,
  makeHttpBoundaryFixture,
} from "./http-boundary-fixtures.js";
import { requireIsolatedTestDatabase } from "./isolated-test-database.js";

export const heroName = "Mietek Żul";

export const character = { accountId: "1", characterId: "2" };

export const partner = {
  "x-auth-user-id": "partner",
  "x-auth-discord-id": "discord-partner",
};

export const mapIds = Array.from({ length: 32 }, (_, i) => i + 1);

export const createHeroSearchFixture = (rabbit?: RabbitMessagingService) => {
  const fixture = makeHttpBoundaryFixture(rabbit && { rabbit });
  let database: ApiDatabaseValue;

  const connect = async () => {
    requireIsolatedTestDatabase();
    ({ database } = await fixture.connect());
    await fixture.databaseRuntime.runPromise(
      Effect.gen(function* () {
        yield* database.insert(worldMapTable).values(
          mapIds.map((mapId) => ({
            mapId,
            data: {
              mapId,
              name: `Mapa ${mapId}`,
              file: "map.png",
              width: 32,
              height: 32,
              gateways: [],
              spawns: [
                {
                  name: heroName,
                  lvl: 25,
                  kind: "HERO" as const,
                  pos:
                    mapId === 2
                      ? [
                          [1, 1],
                          [28, 1],
                        ]
                      : [[1, 1]],
                },
              ],
            },
          })),
        );
        yield* database.insert(userCharactersLootlogSettingsTable).values(
          [
            { ...character, userId: caller.discordId },
            {
              accountId: "3",
              characterId: "4",
              userId: partner["x-auth-discord-id"],
            },
          ].map((player) => ({
            ...player,
            catchingGuildIds: [authorizedGuildId],
            updatedAt: new Date(),
          })),
        );
      }),
    );
  };

  const reset = async () => {
    await fixture.reset();
    await fixture.databaseRuntime.runPromise(
      Effect.gen(function* () {
        const [member] = yield* database
          .insert(memberTable)
          .values({
            userId: partner["x-auth-discord-id"],
            globalUserId: partner["x-auth-user-id"],
            guildId: authorizedGuildId,
            name: "Partner",
            lastDiscordSyncAt: new Date(),
            updatedAt: new Date(),
          })
          .returning();

        if (!member) throw new Error("Missing partner");
        yield* database.insert(roleTable).values({
          id: "hero-runner",
          guildId: authorizedGuildId,
          name: "Hero runner",
          updatedAt: new Date(),
          permissions: [
            Capability.LOOTLOG_ACCESS,
            Capability.LOOTLOG_LOOTS_WRITE,
            Capability.LOOTLOG_TIMERS_READ,
            Capability.LOOTLOG_HERO_SIGHTINGS_READ,
            Capability.LOOTLOG_HERO_SIGHTINGS_WRITE,
          ],
        });
        yield* database
          .insert(memberToRoleTable)
          .values({ A: member.id, B: "hero-runner" });
      }),
    );
  };

  return { ...fixture, connect, reset };
};
