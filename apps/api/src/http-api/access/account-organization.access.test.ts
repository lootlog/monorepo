import { DEFAULT_LOOT_DRAW_EXCLUDED_NPC_TYPES } from "@lootlog/domain/loot-draw";
import { AccessRequirement } from "@lootlog/domain/access-policy";
import { SchemaErrorResponseLive } from "@lootlog/protocol/http/schema-error-response";
import { apiKeyEndpointPolicyLayer } from "@lootlog/protocol/http/api-key-http";
import { describe, expect, it } from "bun:test";
import { Effect, FileSystem, Layer, Path, Schema } from "effect";
import { Capability } from "@lootlog/schema/permissions";
import { Etag, HttpPlatform, HttpRouter } from "effect/http";
import { HttpApiTest } from "effect/http-api";
import { BearerSecurityMiddleware } from "#src/contracts/api-shared";
import { OrganizationSummary } from "#src/contracts/shared";
import { UserPreferencesResponse } from "#src/contracts/users/schemas";
import { LootlogApi } from "../lootlog-api.js";

import { ForwardAuthIdentity } from "#src/runtime/auth/forward-auth-identity";
import {
  GuildsHandlers,
  updateGuildConfiguration,
} from "../handlers/guilds/guilds.handlers.js";
import { AccountOrganizationData } from "#src/guilds/account-organization-data";
import { GuildConfigurationData } from "#src/guilds/guild-configuration-data";
import { OrganizationAnnouncementData } from "#src/guilds/organization-announcement-data";
import {
  getCurrentUserPreferences,
  updateCurrentUserPreferences,
} from "../handlers/users/users.handlers.js";
import {
  AccountOrganizationAccessDenied,
  AccountOrganizationAuthorization,
  AccountOrganizationNotFound,
} from "./account-organization.access.js";

import { makeManageableGuilds } from "#src/guilds/manageable-guilds.data-layer";
import type { DiscordGuildSyncState } from "@lootlog/schema/discord";
import { createGuildFixture } from "../../../test/organization-fixtures.js";

const identity = { userId: "user-a", discordId: "discord-a" };

const httpApiTestServices = Layer.mergeAll(
  Path.layer,
  Etag.layerWeak,
  HttpPlatform.layer,
).pipe(Layer.provideMerge(FileSystem.layerNoop({})));

const userPreferences = {
  userId: identity.userId,
  guildsOrder: ["guild-a"],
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

const guild = {
  id: "guild-a",
  name: "Guild A",
  icon: null,
  vanityUrl: null,
  ownerId: "discord-owner",
  publicStatsCardEnabled: false,
  reservationMaxDurationMinutes: 120,
  reservationMinDurationMinutes: 15,
  reservationTimeGranularityMinutes: 15,
  reservationMaxAdvanceDays: 14,
  reservationActiveLimitPerSpot: 1,
  lootDrawExcludedNpcTypes: [...DEFAULT_LOOT_DRAW_EXCLUDED_NPC_TYPES],
};

const guildRow = createGuildFixture({
  id: guild.id,
  name: guild.name,
  ownerId: guild.ownerId,
});

const syncState: DiscordGuildSyncState = {
  guildId: guild.id,
  status: "SYNCED",
  hasRequiredPermissions: true,
  requiredPermissions: [],
  grantedPermissions: [],
  missingPermissions: [],
  channelCount: 0,
  selectableChannelCount: 0,
  lastAttemptAt: null,
  lastSuccessAt: null,
  lastError: null,
  updatedAt: new Date(0).toISOString(),
};

const makeData = (
  overrides: Partial<AccountOrganizationData["Service"]> = {},
) =>
  AccountOrganizationData.of({
    deleteAccount: () => Effect.undefined,
    getUserPreferences: () => Effect.succeed(userPreferences),
    getUserLimits: () =>
      Effect.succeed({
        notificationRules: 10,
        watchedItems: 10,
        customThemes: 2,
        apiKeys: 10,
        equipmentSets: 10,
      }),
    userOwnsTheme: () => Effect.succeed(true),
    updateUserPreferences: () => Effect.succeed(userPreferences),
    getCurrentUserGuilds: () => Effect.succeed([]),
    getCurrentUserAccessibleGuilds: () => Effect.succeed([]),
    getManageableUserGuilds: () => Effect.succeed([]),
    getGuildDiscordSyncStatus: () => Effect.succeed(syncState),
    refreshGuildDiscordSync: () => Effect.succeed(syncState),
    ...overrides,
  });

const makeGuildConfigurationData = (
  overrides: Partial<GuildConfigurationData["Service"]> = {},
) =>
  GuildConfigurationData.of({
    getGuildById: () => Effect.succeed(guild),
    updateGuildConfig: () => Effect.succeed(guildRow),
    getWorldsByGuildId: () => Effect.succeed([]),
    ...overrides,
  });

const unexpectedAnnouncementRead = () =>
  Effect.die(new Error("announcement data read without access"));

const makeAnnouncementData = (
  overrides: Partial<OrganizationAnnouncementData["Service"]> = {},
) =>
  OrganizationAnnouncementData.of({
    get: unexpectedAnnouncementRead,
    getMany: unexpectedAnnouncementRead,
    set: unexpectedAnnouncementRead,
    ...overrides,
  });

const makeAuthorization = (
  overrides: Partial<AccountOrganizationAuthorization["Service"]> = {},
) =>
  AccountOrganizationAuthorization.of({
    identity: Effect.succeed(identity),
    requireGuild: ({ guildId }) =>
      Effect.succeed({
        guildId,
        permissions: [Capability.LOOTLOG_ACCESS],
      }),
    ...overrides,
  });

const provideServices = (
  authorization: AccountOrganizationAuthorization["Service"],
  data: AccountOrganizationData["Service"],
  guildConfiguration: GuildConfigurationData["Service"] = makeGuildConfigurationData(),
  announcements: OrganizationAnnouncementData["Service"] = makeAnnouncementData(),
) =>
  Layer.mergeAll(
    Layer.succeed(ForwardAuthIdentity, {
      userId: "user",
      discordId: "discord",
    }),
    Layer.succeed(AccountOrganizationAuthorization, authorization),
    Layer.succeed(AccountOrganizationData, data),
    Layer.succeed(GuildConfigurationData, guildConfiguration),
    Layer.succeed(OrganizationAnnouncementData, announcements),
  );

describe("Users and Guilds HttpApi handlers", () => {
  it("returns Discord installation candidates without requiring existing Organization fields", async () => {
    const getManageableUserGuilds = makeManageableGuilds(() =>
      Effect.succeed([
        {
          id: "admin-guild",
          name: "Admin guild",
          icon: null,
          banner: null,
          owner: false,
          permissions: "8",
          features: [],
        },
        {
          id: "member-guild",
          name: "Member guild",
          icon: null,
          banner: null,
          owner: false,
          permissions: "0",
          features: [],
        },
      ]),
    );

    const bearer = BearerSecurityMiddleware.of({
      bearer: (httpEffect) =>
        Effect.provideService(httpEffect, ForwardAuthIdentity, identity),
    });

    const services = provideServices(
      makeAuthorization(),
      makeData({ getManageableUserGuilds }),
    );

    const responseEffect = Effect.scoped(
      Effect.gen(function* () {
        const client = yield* HttpApiTest.groups(LootlogApi, ["guilds"]).pipe(
          Effect.provide(
            GuildsHandlers.pipe(HttpRouter.provideRequest(services)),
          ),
          Effect.provideService(BearerSecurityMiddleware, bearer),
          Effect.provide([
            apiKeyEndpointPolicyLayer("main"),
            SchemaErrorResponseLive,
          ]),
        );

        return yield* client.guilds.GuildsControllerGetManageableUserGuilds();
      }),
    ).pipe(
      Effect.provide([
        provideServices(
          makeAuthorization(),
          makeData({ getManageableUserGuilds }),
        ),
        httpApiTestServices,
      ]),
    );

    const response = await Effect.runPromise(responseEffect);
    expect(response).toEqual([
      { id: "admin-guild", name: "Admin guild", icon: null },
    ]);
  });

  it.each([
    new AccountOrganizationAccessDenied({ status: 403, code: "FORBIDDEN" }),
    new AccountOrganizationNotFound({ status: 404, code: "GUILD_NOT_FOUND" }),
  ])("preserves Organization access status", async (denied) => {
    const services = provideServices(
      makeAuthorization({ requireGuild: () => Effect.fail(denied) }),
      makeData(),
    );

    const bearer = BearerSecurityMiddleware.of({
      bearer: (httpEffect) =>
        Effect.provideService(httpEffect, ForwardAuthIdentity, identity),
    });

    const responsesEffect = Effect.scoped(
      Effect.gen(function* () {
        const client = yield* HttpApiTest.groups(LootlogApi, ["guilds"]).pipe(
          Effect.provide(
            GuildsHandlers.pipe(HttpRouter.provideRequest(services)),
          ),
          Effect.provideService(BearerSecurityMiddleware, bearer),
          Effect.provide([
            apiKeyEndpointPolicyLayer("main"),
            SchemaErrorResponseLive,
          ]),
        );

        return yield* Effect.all([
          client.guilds.GuildsControllerGetGuildById({
            params: { guildId: "guild-forbidden" },
            responseMode: "response-only",
          }),
          client.guilds.GuildsControllerGetGuildPermissions({
            params: { guildId: "guild-forbidden" },
            responseMode: "response-only",
          }),
          client.guilds.GuildsControllerGetGuildAnnouncement({
            params: { guildId: "guild-forbidden" },
            responseMode: "response-only",
          }),
          client.guilds.GuildsControllerUpdateGuildAnnouncement({
            params: { guildId: "guild-forbidden" },
            payload: { text: "Ogłoszenie", enabled: true },
            responseMode: "response-only",
          }),
        ]);
      }),
    ).pipe(Effect.provide([services, httpApiTestServices]));

    const runnableResponsesEffect = responsesEffect;
    const responses = await Effect.runPromise(runnableResponsesEffect);

    expect(responses.map(({ status }) => status)).toEqual([
      denied.status,
      denied.status,
      denied.status,
      denied.status,
    ]);
  });

  it("returns current user preferences through the generated response schema", async () => {
    const userIds: string[] = [];

    const layer = provideServices(
      makeAuthorization(),
      makeData({
        getUserPreferences: (userId) => {
          userIds.push(userId);

          return Effect.succeed(userPreferences);
        },
      }),
    );

    const response = await Effect.runPromise(
      getCurrentUserPreferences().pipe(Effect.provide(layer)),
    );

    expect(userIds).toEqual([identity.userId]);
    expect(response).toEqual(userPreferences);
    expect(Schema.is(UserPreferencesResponse)(response)).toBe(true);
  });

  it("refuses to select another User's theme before saving preferences", async () => {
    const ownershipChecks: Array<[string, string]> = [];

    let saved = false;

    const layer = provideServices(
      makeAuthorization(),
      makeData({
        userOwnsTheme: (userId, themeId) => {
          ownershipChecks.push([userId, themeId]);

          return Effect.succeed(false);
        },
        updateUserPreferences: () => {
          saved = true;

          return Effect.succeed(userPreferences);
        },
      }),
    );

    const themeId = "123e4567-e89b-12d3-a456-426614174000";

    const error = await Effect.runPromise(
      Effect.flip(
        updateCurrentUserPreferences({ theme: `custom:${themeId}` }).pipe(
          Effect.provide(layer),
        ),
      ),
    );

    expect(ownershipChecks).toEqual([[identity.userId, themeId]]);
    expect(error).toMatchObject({ status: 404, code: "USER_THEME_NOT_FOUND" });
    expect(saved).toBe(false);
  });

  it("fails closed on missing authentication before user data access", async () => {
    const denied = new AccountOrganizationAccessDenied({
      status: 401,
      code: "AUTH_REQUIRED",
    });

    let dataCalled = false;

    const layer = provideServices(
      makeAuthorization({ identity: Effect.fail(denied) }),
      makeData({
        getUserPreferences: () => {
          dataCalled = true;

          return Effect.succeed(userPreferences);
        },
      }),
    );

    const error = await Effect.runPromise(
      Effect.flip(getCurrentUserPreferences().pipe(Effect.provide(layer))),
    );

    expect(error).toBe(denied);
    expect(dataCalled).toBe(false);
  });

  it("updates only the canonical authorized Organization with OWNER or ADMIN", async () => {
    const authorizationCalls: Array<{
      guildId: string;
      anyOf: ReadonlyArray<string>;
    }> = [];

    const updateCalls: string[] = [];

    const layer = provideServices(
      makeAuthorization({
        requireGuild: (options) => {
          authorizationCalls.push(options);

          return Effect.succeed({
            guildId: "guild-a",
            permissions: [Capability.ADMIN],
          });
        },
      }),
      makeData(),
      makeGuildConfigurationData({
        updateGuildConfig: (guildId) => {
          updateCalls.push(guildId);

          return Effect.succeed(guildRow);
        },
      }),
    );

    const response = await Effect.runPromise(
      updateGuildConfiguration("guild-alias", {
        publicStatsCardEnabled: false,
      }).pipe(Effect.provide(layer)),
    );

    expect(authorizationCalls).toEqual([
      {
        guildId: "guild-alias",
        anyOf: AccessRequirement.ADMINISTER,
      },
    ]);
    expect(updateCalls).toEqual(["guild-a"]);
    expect(Schema.is(OrganizationSummary)(response)).toBe(true);
  });

  it("writes the announcement of the canonical Organization as an administrator and reads it with Lootlog access", async () => {
    const authorizationCalls: Array<{
      guildId: string;
      anyOf: ReadonlyArray<string>;
    }> = [];

    const writes: Array<{
      guildId: string;
      text: string;
      enabled: boolean;
      userId: string;
    }> = [];

    const announcement = {
      text: "Zbiórka o 20:00",
      enabled: true,
      updatedAt: "2026-12-11T08:00:00.000Z",
    };

    const services = provideServices(
      makeAuthorization({
        requireGuild: (options) => {
          authorizationCalls.push(options);

          return Effect.succeed({
            guildId: "guild-a",
            permissions: [Capability.ADMIN],
          });
        },
      }),
      makeData(),
      makeGuildConfigurationData(),
      makeAnnouncementData({
        get: () => Effect.succeed(announcement),
        set: (options) => {
          writes.push(options);

          return Effect.succeed(options.text ? announcement : null);
        },
      }),
    );

    const bearer = BearerSecurityMiddleware.of({
      bearer: (httpEffect) =>
        Effect.provideService(httpEffect, ForwardAuthIdentity, identity),
    });

    const responses = await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const client = yield* HttpApiTest.groups(LootlogApi, ["guilds"]).pipe(
            Effect.provide(
              GuildsHandlers.pipe(HttpRouter.provideRequest(services)),
            ),
            Effect.provideService(BearerSecurityMiddleware, bearer),
            Effect.provide([
              apiKeyEndpointPolicyLayer("main"),
              SchemaErrorResponseLive,
            ]),
          );

          return yield* Effect.all([
            client.guilds.GuildsControllerUpdateGuildAnnouncement({
              params: { guildId: "guild-alias" },
              payload: { text: announcement.text, enabled: true },
            }),
            client.guilds.GuildsControllerUpdateGuildAnnouncement({
              params: { guildId: "guild-alias" },
              payload: { text: "", enabled: false },
            }),
            client.guilds.GuildsControllerGetGuildAnnouncement({
              params: { guildId: "guild-alias" },
            }),
          ]);
        }),
      ).pipe(Effect.provide([services, httpApiTestServices])),
    );

    expect(responses).toEqual([announcement, null, announcement]);
    expect(authorizationCalls).toEqual([
      { guildId: "guild-alias", anyOf: AccessRequirement.ADMINISTER },
      { guildId: "guild-alias", anyOf: AccessRequirement.ADMINISTER },
      { guildId: "guild-alias", anyOf: [Capability.LOOTLOG_ACCESS] },
    ]);
    expect(writes).toEqual([
      {
        guildId: "guild-a",
        text: announcement.text,
        enabled: true,
        userId: identity.userId,
      },
      { guildId: "guild-a", text: "", enabled: false, userId: identity.userId },
    ]);
  });

  it("fails closed on forbidden guild access before mutation", async () => {
    const denied = new AccountOrganizationAccessDenied({
      status: 403,
      code: "GUILD_MANAGE_REQUIRED",
    });

    let updateCalled = false;

    const layer = provideServices(
      makeAuthorization({ requireGuild: () => Effect.fail(denied) }),
      makeData(),
      makeGuildConfigurationData({
        updateGuildConfig: () => {
          updateCalled = true;

          return Effect.succeed(guildRow);
        },
      }),
    );

    const error = await Effect.runPromise(
      Effect.flip(
        updateGuildConfiguration("guild-a", {}).pipe(Effect.provide(layer)),
      ),
    );

    expect(error).toBe(denied);
    expect(updateCalled).toBe(false);
  });

  it("does not cross the Organization boundary when the guild is not found", async () => {
    const notFound = new AccountOrganizationNotFound({
      status: 404,
      code: "GUILD_NOT_FOUND",
    });

    let updateCalled = false;

    const layer = provideServices(
      makeAuthorization({ requireGuild: () => Effect.fail(notFound) }),
      makeData(),
      makeGuildConfigurationData({
        updateGuildConfig: () => {
          updateCalled = true;

          return Effect.succeed(guildRow);
        },
      }),
    );

    const error = await Effect.runPromise(
      Effect.flip(
        updateGuildConfiguration("guild-b", {}).pipe(Effect.provide(layer)),
      ),
    );

    expect(error).toBe(notFound);
    expect(updateCalled).toBe(false);
  });
});
