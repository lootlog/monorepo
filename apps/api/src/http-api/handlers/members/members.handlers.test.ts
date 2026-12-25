import { ForwardAuthIdentity } from "#src/runtime/auth/forward-auth-identity";
import { AccessRequirement } from "@lootlog/domain/access-policy";
import { createMemberFixture } from "../../../../test/organization-fixtures.js";
import { describe, expect, it } from "bun:test";
import { Effect, FileSystem, Layer, Path, Schema } from "effect";
import { Etag, HttpPlatform, HttpRouter } from "effect/http";
import { HttpApiTest } from "effect/http-api";
import { apiKeyEndpointPolicyLayer } from "@lootlog/protocol/http/api-key-http";
import {
  DependencyUnavailableError,
  InvalidRequestError,
} from "@lootlog/protocol/http/errors";
import { SchemaErrorResponseLive } from "@lootlog/protocol/http/schema-error-response";
import { BearerSecurityMiddleware } from "#src/contracts/api-shared";
import { LootlogApi } from "../../lootlog-api.js";
import { Capability } from "@lootlog/schema/permissions";
import {
  MemberBoundary,
  MemberRefreshJobBoundary,
} from "#src/members/member-response.schema";
import { decodeDomainJson } from "../../domain-json.schema.js";
import {
  MemberRefreshJobResponse,
  MemberResponse,
} from "#src/contracts/members/schemas";
import {
  MembersData,
  MembersOperationError,
  MemberReadData,
  MemberRefreshJobData,
} from "#src/members/members-data";
import {
  deactivateGuildMember,
  getCurrentMember,
  MembersAccessDenied,
  MembersAuthorization,
  MembersHandlers,
  MembersNotFound,
  refreshGuildMember,
} from "./members.handlers.js";

const identity = { userId: "user-a", discordId: "discord-admin" };

const access = {
  ...identity,
  guildId: "guild-a",
  permissions: [Capability.ADMIN, Capability.LOOTLOG_ACCESS],
};

const member = {
  ...createMemberFixture(),
  id: 1,
  userId: "discord-member",
  guildId: "guild-a",
  type: "USER" as const,
  name: "Member",
  avatar: null,
  banner: null,
  active: true,
  roles: [],
  globalUserId: "internal-user",
  updatedAt: new Date("2026-09-02T12:00:00.000Z"),
};

const refreshJob = {
  id: 7,
  guildId: "guild-a",
  requestedBy: identity.discordId,
  status: "PENDING" as const,
  totalMembers: 1,
  processedMembers: 0,
  failedMembers: 0,
  completedAt: null,
  createdAt: new Date("2026-09-02T12:00:00.000Z"),
  updatedAt: new Date("2026-09-02T12:00:00.000Z"),
  nextAvailableAt: new Date("2026-09-02T12:05:00.000Z"),
};

const makeData = (overrides: Partial<MembersData["Service"]> = {}) =>
  MembersData.of({
    getMe: () => Effect.succeed(member),
    findStoredMember: () => Effect.succeed(member),
    refreshMember: () => Effect.succeed(member),
    deactivateMember: () => Effect.succeed({ ...member, active: false }),
    refreshAllMembers: () => Effect.succeed(refreshJob),
    ...overrides,
  });

const makeRefreshJobData = (
  overrides: Partial<MemberRefreshJobData["Service"]> = {},
) =>
  MemberRefreshJobData.of({
    getLatestRefreshJob: () => Effect.succeed(null),
    getRefreshJobStatus: () => Effect.succeed(refreshJob),
    ...overrides,
  });

const makeReadData = (overrides: Partial<MemberReadData["Service"]> = {}) =>
  MemberReadData.of({
    getLootlogConfigSummary: () =>
      Effect.succeed({
        memberUserId: member.userId,
        guildId: "guild-a",
        isActive: true,
        configuredCharacterCount: 0,
        enabledCharacterCount: 0,
        characters: [],
      }),
    getGuildMembers: () => Effect.succeed([]),
    getGuildMemberReferences: () => Effect.succeed([]),
    getGuildMembersSummary: () => Effect.succeed([]),
    ...overrides,
  });

const makeAuthorization = (
  overrides: Partial<MembersAuthorization["Service"]> = {},
) =>
  MembersAuthorization.of({
    identity: Effect.succeed(identity),
    requireGuild: () => Effect.succeed(access),
    ...overrides,
  });

const provideServices = (
  authorization: MembersAuthorization["Service"],
  data: MembersData["Service"],
  reads: MemberReadData["Service"] = makeReadData(),
  refreshJobs: MemberRefreshJobData["Service"] = makeRefreshJobData(),
) =>
  Layer.mergeAll(
    Layer.succeed(ForwardAuthIdentity, {
      userId: "user",
      discordId: "discord",
    }),
    Layer.succeed(MembersAuthorization, authorization),
    Layer.succeed(MembersData, data),
    Layer.succeed(MemberReadData, reads),
    Layer.succeed(MemberRefreshJobData, refreshJobs),
  );

describe("Members HttpApi handlers", () => {
  it("returns the authenticated member through the generated response schema", async () => {
    const calls: unknown[] = [];

    const layer = provideServices(
      makeAuthorization(),
      makeData({
        getMe: (current, guildId, refresh) => {
          calls.push({ current, guildId, refresh });

          return Effect.succeed(member);
        },
      }),
    );

    const response = await Effect.runPromise(
      getCurrentMember("guild-a").pipe(Effect.provide(layer)),
    );

    expect(calls).toEqual([
      { current: identity, guildId: "guild-a", refresh: false },
    ]);
    expect(response?.updatedAt).toBe("2026-09-02T12:00:00.000Z");
    expect(Schema.is(MemberResponse)(response)).toBe(true);
  });

  it("fails closed before a privileged refresh when capability checks fail", async () => {
    const denied = new MembersAccessDenied({
      status: 403,
      code: "MEMBER_ADMIN_REQUIRED",
    });

    let dataCalled = false;

    const layer = provideServices(
      makeAuthorization({ requireGuild: () => Effect.fail(denied) }),
      makeData({
        refreshMember: () => {
          dataCalled = true;

          return Effect.succeed(member);
        },
      }),
    );

    const error = await Effect.runPromise(
      Effect.flip(
        refreshGuildMember("guild-a", "discord-member").pipe(
          Effect.provide(layer),
        ),
      ),
    );

    expect(error).toBe(denied);
    expect(dataCalled).toBe(false);
  });

  it("keeps a member in another Organization hidden as not-found", async () => {
    const hidden = new MembersNotFound({
      status: 404,
      code: "MEMBER_NOT_FOUND",
    });

    let dataCalled = false;

    const layer = provideServices(
      makeAuthorization({ requireGuild: () => Effect.fail(hidden) }),
      makeData({
        deactivateMember: () => {
          dataCalled = true;

          return Effect.succeed(member);
        },
      }),
    );

    const error = await Effect.runPromise(
      Effect.flip(
        deactivateGuildMember("guild-b", "discord-member").pipe(
          Effect.provide(layer),
        ),
      ),
    );

    expect(error).toBe(hidden);
    expect(dataCalled).toBe(false);
  });

  it("uses canonical Organization scope for refresh and deactivate mutations", async () => {
    const authorizationCalls: unknown[] = [];
    const mutationCalls: unknown[] = [];

    const layer = provideServices(
      makeAuthorization({
        requireGuild: (options) => {
          authorizationCalls.push(options);

          return Effect.succeed(access);
        },
      }),
      makeData({
        refreshMember: (guildId, discordId) => {
          mutationCalls.push({ kind: "refresh", guildId, discordId });

          return Effect.succeed(member);
        },
        deactivateMember: (guildId, discordId) => {
          mutationCalls.push({ kind: "deactivate", guildId, discordId });

          return Effect.succeed({ ...member, active: false });
        },
      }),
    );

    await Effect.runPromise(
      refreshGuildMember("guild-alias", "discord-member").pipe(
        Effect.provide(layer),
      ),
    );

    const deactivated = await Effect.runPromise(
      deactivateGuildMember("guild-alias", "discord-member").pipe(
        Effect.provide(layer),
      ),
    );

    expect(authorizationCalls).toEqual([
      {
        guildId: "guild-alias",
        anyOf: AccessRequirement.ADMINISTER,
      },
      {
        guildId: "guild-alias",
        anyOf: AccessRequirement.ADMINISTER,
      },
    ]);
    expect(mutationCalls).toEqual([
      { kind: "refresh", guildId: "guild-a", discordId: "discord-member" },
      {
        kind: "deactivate",
        guildId: "guild-a",
        discordId: "discord-member",
      },
    ]);
    expect(deactivated.active).toBe(false);
  });
});

describe("Members HTTP error responses", () => {
  it.each([
    {
      cause: new InvalidRequestError({ code: "MEMBER_TTL_ACTIVE" }),
      status: 400,
      body: { code: "MEMBER_TTL_ACTIVE" },
      retryAfter: undefined,
    },
    {
      cause: new DependencyUnavailableError({
        code: "AUTH_SERVICE_UNAVAILABLE",
        retryAfterMs: 60_000,
      }),
      status: 503,
      body: {
        code: "AUTH_SERVICE_UNAVAILABLE",
        message: "Service unavailable",
      },
      retryAfter: "60",
    },
  ])(
    "answers a refused refresh with its own $status",
    async ({ cause, status, body, retryAfter }) => {
      const services = provideServices(
        makeAuthorization(),
        makeData({
          refreshMember: () =>
            Effect.fail(new MembersOperationError({ cause })),
        }),
      );

      const bearer = BearerSecurityMiddleware.of({
        bearer: (effect) =>
          Effect.provideService(effect, ForwardAuthIdentity, identity),
      });

      const platform = Layer.mergeAll(
        Path.layer,
        Etag.layerWeak,
        HttpPlatform.layer,
      ).pipe(Layer.provideMerge(FileSystem.layerNoop({})));

      const answer = await Effect.runPromise(
        Effect.scoped(
          HttpApiTest.groups(LootlogApi, ["members"]).pipe(
            Effect.provide(
              MembersHandlers.pipe(HttpRouter.provideRequest(services)),
            ),
            Effect.provideService(BearerSecurityMiddleware, bearer),
            Effect.provide([
              apiKeyEndpointPolicyLayer("main"),
              SchemaErrorResponseLive,
            ]),
            Effect.flatMap((client) =>
              client.refreshMember({
                params: { guildId: "guild-a", discordId: "discord-member" },
                responseMode: "response-only",
              }),
            ),
            Effect.flatMap((response) =>
              Effect.map(response.text, (text) => ({
                status: response.status,
                retryAfter: response.headers["retry-after"],
                body: JSON.parse(text),
              })),
            ),
          ),
        ).pipe(Effect.provide([services, platform])),
      );

      expect(answer).toEqual({ status, retryAfter, body });
    },
  );
});

describe("member response projections", () => {
  it("preserves member dates, nulls and omitted fields", async () => {
    for (const updatedAt of [
      member.updatedAt,
      member.updatedAt.toISOString(),
    ]) {
      const value = {
        ...member,
        updatedAt,
        lastDiscordSyncAt: member.updatedAt,
        nextRefreshAt: null,
      };

      expect(
        await Effect.runPromise(Schema.decodeEffect(MemberBoundary)(value)),
      ).toEqual(
        await Effect.runPromise(decodeDomainJson(MemberResponse, value)),
      );
    }

    for (const value of [
      { ...member, lastDiscordSyncAt: undefined },
      { ...member, updatedAt: new Date(Number.NaN) },
      { ...member, updatedAt: "invalid" },
      { ...member, id: Infinity },
      { ...member, roles: [{ id: 1 }] },
    ]) {
      expect(
        await Effect.runPromise(
          Effect.isFailure(Schema.decodeUnknownEffect(MemberBoundary)(value)),
        ),
      ).toBe(true);
      expect(
        await Effect.runPromise(
          Effect.isFailure(decodeDomainJson(MemberResponse, value)),
        ),
      ).toBe(true);
    }
  });

  it("preserves refresh job dates and rejects malformed producer values", async () => {
    const job = {
      id: 1,
      guildId: "guild-a",
      status: "PENDING",
      totalMembers: 4,
      processedMembers: 0,
      failedMembers: 0,
      createdAt: member.updatedAt,
      nextAvailableAt: member.updatedAt,
    };

    for (const value of [
      job,
      { ...job, completedAt: null },
      { ...job, completedAt: member.updatedAt },
      { ...job, createdAt: member.updatedAt.toISOString() },
    ]) {
      expect(
        await Effect.runPromise(
          Schema.decodeUnknownEffect(MemberRefreshJobBoundary)(value),
        ),
      ).toEqual(
        await Effect.runPromise(
          decodeDomainJson(MemberRefreshJobResponse, value),
        ),
      );
    }

    for (const value of [
      { ...job, completedAt: undefined },
      { ...job, createdAt: "invalid" },
      { ...job, completedAt: new Date(Number.NaN) },
      { ...job, totalMembers: "4" },
    ]) {
      expect(
        await Effect.runPromise(
          Effect.isFailure(
            Schema.decodeUnknownEffect(MemberRefreshJobBoundary)(value),
          ),
        ),
      ).toBe(true);
      expect(
        await Effect.runPromise(
          Effect.isFailure(decodeDomainJson(MemberRefreshJobResponse, value)),
        ),
      ).toBe(true);
    }
  });
});
