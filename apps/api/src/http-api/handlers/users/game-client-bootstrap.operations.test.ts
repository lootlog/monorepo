import { ForwardAuthIdentity } from "#src/runtime/auth/forward-auth-identity";
import { describe, expect, it } from "bun:test";
import { Effect, Layer } from "effect";
import { Capability } from "@lootlog/schema/permissions";
import {
  AccountOrganizationData,
  AccountOrganizationOperationError,
} from "#src/guilds/account-organization-data";
import { AccountOrganizationAuthorization } from "../../access/account-organization.access.js";
import { SettingsData } from "#src/settings-documents/settings-data";
import { SettingsIdentity } from "../preferences/preferences.operations.js";
import {
  UserLootlogConfigData,
  UserLootlogConfigOperationError,
} from "#src/lootlog-config/user-lootlog-config-data";
import type { AccountLootlogConfigResponse } from "#src/contracts/user-lootlog-config/schemas";
import type { CharacterAuraQuery } from "#src/contracts/character-auras/schemas";
import { UserLootlogConfigIdentity } from "../user-lootlog-config/user-lootlog-config.handlers.js";
import { CharacterAurasData } from "#src/character-auras/character-auras-data";
import { CharacterAurasIdentity } from "../character-auras/character-auras.handlers.js";
import { OrganizationAnnouncementData } from "#src/guilds/organization-announcement-data";
import { getGameClientBootstrap } from "./game-client-bootstrap.operations.js";

const identity = { userId: "user-a", discordId: "discord-a" };

const accessibleGuild = {
  id: "guild-a",
  name: "Guild A",
  icon: null,
  vanityUrl: null,
  ownerId: "discord-owner",
  publicStatsCardEnabled: false,
  hasLootlogAccess: true,
  isAccessDataStale: false,
};

const userPreferences = {
  userId: identity.userId,
  guildsOrder: [],
  hiddenGuildIds: [],
  theme: "default",
  chatAppearance: {
    npcLayout: "tile" as const,
    fontScalePercent: 100,
    messageGapPx: 4,
    showTimestamp: true,
    showGuildLabel: true,
    showNpcAvatar: true,
    showNpcLevel: true,
    showNpcLocationAndCoordinates: true,
  },
  mutes: { players: [], npcs: [] },
};

const failure = (cause: string) => Effect.fail(new Error(cause));

const notReadAtStartup = () => Effect.die(new Error("not read at startup"));

type StartupReads = {
  readonly auraQuery?: CharacterAuraQuery;
  readonly accessibleGuilds?: Effect.Effect<(typeof accessibleGuild)[], Error>;
  readonly lootlogConfig?: Effect.Effect<AccountLootlogConfigResponse, Error>;
  readonly guildPreferenceQueries?: unknown[];
  readonly announcementQueries?: ReadonlyArray<string>[];
};

const original = {
  gameVersion: "pl",
  gameAccountId: "202",
  characterId: "7",
  auraId: "skyborne",
} as const;

const kyubi = { ...original, characterId: "8", auraId: "kyubi" } as const;

const cranes = { ...original, characterId: "9", auraId: "cranes" } as const;

const equipped = [original, kyubi, cranes];

const announcement = {
  text: "Zbiórka na Tytana o 20:00",
  enabled: true,
  updatedAt: "2026-12-11T08:00:00.000Z",
};

const run = ({
  auraQuery,
  accessibleGuilds = Effect.succeed([accessibleGuild]),
  lootlogConfig = Effect.succeed({}),
  guildPreferenceQueries = [],
  announcementQueries = [],
}: StartupReads = {}) =>
  Effect.runPromise(
    getGameClientBootstrap({
      gameAccountId: "202",
      characterId: "7",
      ...auraQuery,
    }).pipe(
      Effect.provide([
        Layer.succeed(ForwardAuthIdentity, {
          userId: "user",
          discordId: "discord",
        }),
        Layer.succeed(
          AccountOrganizationAuthorization,
          AccountOrganizationAuthorization.of({
            identity: Effect.succeed(identity),
            requireGuild: ({ guildId }) =>
              Effect.succeed({
                guildId,
                permissions: [Capability.LOOTLOG_ACCESS],
              }),
          }),
        ),
        Layer.succeed(
          AccountOrganizationData,
          AccountOrganizationData.of({
            deleteAccount: notReadAtStartup,
            getUserPreferences: () => Effect.succeed(userPreferences),
            getUserLimits: notReadAtStartup,
            userOwnsTheme: notReadAtStartup,
            updateUserPreferences: notReadAtStartup,
            getCurrentUserGuilds: notReadAtStartup,
            getCurrentUserAccessibleGuilds: () =>
              Effect.mapError(
                accessibleGuilds,
                (cause) => new AccountOrganizationOperationError({ cause }),
              ),
            getManageableUserGuilds: notReadAtStartup,
            getGuildDiscordSyncStatus: notReadAtStartup,
            refreshGuildDiscordSync: notReadAtStartup,
          }),
        ),
        Layer.succeed(
          SettingsIdentity,
          SettingsIdentity.of({ userId: Effect.succeed(identity.userId) }),
        ),
        Layer.succeed(
          SettingsData,
          SettingsData.of({
            getPreferences: () => Effect.succeed({ domains: {} }),
            getGuildPreferences: (_userId, query) => {
              guildPreferenceQueries.push(query);

              return Effect.succeed({ guilds: {} });
            },
            patchPreferences: notReadAtStartup,
          }),
        ),
        Layer.succeed(
          UserLootlogConfigIdentity,
          UserLootlogConfigIdentity.of({
            discordId: Effect.succeed(identity.discordId),
          }),
        ),
        Layer.succeed(
          UserLootlogConfigData,
          UserLootlogConfigData.of({
            getAccount: () =>
              Effect.mapError(
                lootlogConfig,
                (cause) => new UserLootlogConfigOperationError({ cause }),
              ),
            upsertCharacter: notReadAtStartup,
            getPlayersCatchingGuilds: notReadAtStartup,
          }),
        ),
        Layer.succeed(
          OrganizationAnnouncementData,
          OrganizationAnnouncementData.of({
            get: notReadAtStartup,
            getMany: (guildIds) => {
              announcementQueries.push(guildIds);

              return Effect.succeed(
                Object.fromEntries(guildIds.map((id) => [id, announcement])),
              );
            },
            set: notReadAtStartup,
          }),
        ),
        Layer.succeed(
          CharacterAurasIdentity,
          CharacterAurasIdentity.of({
            userId: Effect.succeed(identity.userId),
          }),
        ),
        Layer.succeed(
          CharacterAurasData,
          CharacterAurasData.of({
            getAuras: Effect.succeed({ auras: equipped }),
            getOwnAura: () =>
              Effect.succeed({
                auras: equipped,
                canChange: false,
                personalAuraIds: ["skyborne", "kyubi", "cranes"],
                canGrant: false,
              }),
            updateOwnAura: notReadAtStartup,
            getGrants: notReadAtStartup,
            listGrantHolders: notReadAtStartup(),
            grantPersonalAura: notReadAtStartup,
            revokePersonalAuras: notReadAtStartup,
            refreshUser: notReadAtStartup,
          }),
        ),
      ]),
    ),
  );

describe("getGameClientBootstrap", () => {
  it("limits equipped auras and personal choices to the client's catalog", async () => {
    const legacy = await run();
    const previous = await run({ auraQuery: { auraCatalog: "2" } });
    const current = await run({ auraQuery: { auraCatalog: "3" } });

    expect(legacy.characterAuras?.auras).toEqual([original]);
    expect(legacy.characterAura).toMatchObject({
      auras: [original],
      personalAuraIds: ["skyborne"],
    });
    expect(previous.characterAuras?.auras).toEqual([original, kyubi]);
    expect(previous.characterAura).toMatchObject({
      auras: [original, kyubi],
      personalAuraIds: ["skyborne", "kyubi"],
    });
    expect(current.characterAuras?.auras).toEqual([original, kyubi, cranes]);
    expect(current.characterAura).toMatchObject({
      auras: [original, kyubi, cranes],
      personalAuraIds: ["skyborne", "kyubi", "cranes"],
    });
  });

  it("reads the timer documents of exactly the accessible guilds", async () => {
    const guildPreferenceQueries: unknown[] = [];

    const response = await run({ guildPreferenceQueries });

    expect(guildPreferenceQueries).toEqual([
      { domains: "timers", guildIds: "guild-a" },
    ]);
    expect(response.accessibleGuilds).toEqual([accessibleGuild]);
    expect(response.guildTimerDocuments).toEqual({ guilds: {} });
  });

  it("reads the permissions of every accessible guild by its own endpoint's policy", async () => {
    const response = await run();

    expect(response.guildPermissions).toEqual({
      "guild-a": [Capability.LOOTLOG_ACCESS],
    });
  });

  it("reads the announcements of exactly the accessible guilds", async () => {
    const announcementQueries: ReadonlyArray<string>[] = [];

    const response = await run({ announcementQueries });

    expect(announcementQueries).toEqual([["guild-a"]]);
    expect(response.organizationAnnouncements).toEqual({
      "guild-a": announcement,
    });
  });

  it("reports a failed part as unavailable instead of empty or failing the rest", async () => {
    const response = await run({ lootlogConfig: failure("database down") });

    expect(response.lootlogConfig).toBeNull();
    expect(response.userPreferences).toEqual(userPreferences);
    expect(response.settingsDocuments).toEqual({ domains: {} });
    expect(response.accessibleGuilds).toEqual([accessibleGuild]);
  });

  it("leaves the guild documents unavailable when the guild list is", async () => {
    const guildPreferenceQueries: unknown[] = [];

    const response = await run({
      accessibleGuilds: failure("discord down"),
      guildPreferenceQueries,
    });

    expect(response.accessibleGuilds).toBeNull();
    expect(response.guildTimerDocuments).toBeNull();
    expect(response.guildPermissions).toBeNull();
    expect(response.organizationAnnouncements).toBeNull();
    expect(guildPreferenceQueries).toEqual([]);
  });
});
