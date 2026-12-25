import { afterEach, beforeEach, expect, setSystemTime, test } from "bun:test";
import { RedisError } from "effect/persistence/Redis";
import { MessagingError } from "@lootlog/messaging";
import { OperationError } from "@lootlog/instrumentation/operation";
import { Effect, Result } from "effect";
import { RuntimeEnvironment } from "@lootlog/schema/runtime-environment";
import { createDatabaseBoundary } from "../../test/database-fixtures.js";
import {
  createGuildFixture,
  createMemberFixture,
} from "../../test/organization-fixtures.js";
import {
  guildTable,
  memberTable,
  memberToRoleTable,
  roleTable,
} from "#src/database/drizzle/organization.schema";
import { ErrorKey } from "./error-key.js";
import { makeMemberDelivery } from "./member-delivery.operations.js";
import { makeMemberStore } from "./member.repository.js";
import {
  applicationErrorStatusOrUndefined,
  AuthenticationRequiredError,
  DependencyUnavailableError,
  InvalidRequestError,
} from "@lootlog/protocol/http/errors";
import { makeMembersDataLayer } from "./member-commands.data-layer.js";
import { MembersData } from "./members-data.js";

const fixedNow = new Date("2026-12-01T12:00:00.000Z");

beforeEach(() => setSystemTime(fixedNow));

afterEach(() => setSystemTime());

const storedMembersLayer = makeMembersDataLayer(
  {
    refreshGuildMember: () => Effect.die("Unexpected refresh"),
    recordStaleUse: () => Effect.void,
    enqueueBulkRefresh: () => Effect.void,
    publishRefreshJobUpdate: () => Effect.void,
    deliverMemberChanges: () => Effect.void,
  },
  RuntimeEnvironment.LOCAL,
);

test("manual deactivation delivers its revocation after cache and broker failures without republishing on retry", async () => {
  const boundary = await createDatabaseBoundary();

  try {
    await boundary.run(
      boundary.database.insert(guildTable).values(createGuildFixture()),
    );
    await boundary.run(
      boundary.database
        .insert(memberTable)
        .values(
          createMemberFixture({ userId: "discord-1", globalUserId: "user-1" }),
        ),
    );
    let failInvalidation = true;
    let failDelivery = false;
    const delivered: string[] = [];

    const delivery = makeMemberDelivery(makeMemberStore(boundary.database), {
      clearMemberCaches: () =>
        failInvalidation
          ? Effect.fail(new RedisError({ cause: "cache unavailable" }))
          : Effect.void,
      publishMemberRemoved: ({ globalUserId }) =>
        failDelivery
          ? Effect.fail(
              new MessagingError({
                operation: "publish",
                message: "broker unavailable",
                cause: undefined,
              }),
            )
          : Effect.sync(() => {
              delivered.push(globalUserId);
            }),
      invalidateMember: () => Effect.void,
      publishMemberUpdated: () => Effect.void,
    });

    const membersLayer = makeMembersDataLayer(
      {
        refreshGuildMember: () => Effect.die("Unexpected refresh"),
        recordStaleUse: () => Effect.void,
        enqueueBulkRefresh: () => Effect.void,
        publishRefreshJobUpdate: () => Effect.void,
        deliverMemberChanges: delivery.deliverAll,
      },
      RuntimeEnvironment.LOCAL,
    );

    const deactivate = Effect.gen(function* () {
      const members = yield* MembersData;

      return yield* members.deactivateMember("guild-1", "discord-1");
    }).pipe(Effect.provide(membersLayer));

    expect(await boundary.run(Effect.result(deactivate))).toMatchObject({
      failure: { cause: expect.any(RedisError) },
    });
    expect(delivered).toEqual([]);
    expect(
      (
        await boundary.run(
          makeMemberStore(boundary.database).findMember("discord-1", "guild-1"),
        )
      )?.active,
    ).toBe(false);
    failInvalidation = false;
    failDelivery = true;
    await boundary.run(delivery.dispatchPending());
    expect(delivered).toEqual([]);
    failDelivery = false;
    await boundary.run(delivery.dispatchPending());
    expect(delivered).toEqual(["user-1"]);

    const retried = await boundary.run(Effect.result(deactivate));
    await boundary.run(delivery.dispatchPending());
    expect(delivered).toEqual(["user-1"]);
    expect(Result.isFailure(retried)).toBe(true);

    if (Result.isFailure(retried)) {
      expect(retried.failure.cause).toBeInstanceOf(InvalidRequestError);
      expect(applicationErrorStatusOrUndefined(retried.failure.cause)).toBe(
        400,
      );
      expect(retried.failure.cause).toMatchObject({
        message: ErrorKey.MEMBER_ALREADY_DEACTIVATED,
      });
    }
  } finally {
    await boundary.dispose();
  }
});

test("an API key scoped to one Organization cannot read the owner's membership in another", async () => {
  const boundary = await createDatabaseBoundary();

  try {
    await boundary.run(
      boundary.database
        .insert(guildTable)
        .values([
          createGuildFixture({ id: "111" }),
          createGuildFixture({ id: "222" }),
        ]),
    );
    await boundary.run(
      boundary.database.insert(memberTable).values(
        createMemberFixture({
          userId: "discord-1",
          guildId: "222",
          globalUserId: "user-1",
          lastDiscordSyncAt: fixedNow,
        }),
      ),
    );

    const getMe = (organizationIds: ReadonlyArray<string>) =>
      Effect.gen(function* () {
        const members = yield* MembersData;

        return yield* members.getMe(
          {
            userId: "user-1",
            discordId: "discord-1",
            apiKey: {
              keyId: "key-1",
              organizationIds: [...organizationIds],
              mode: "read",
              personalData: false,
              expiresAt: null,
            },
          },
          "222",
          false,
        );
      }).pipe(Effect.provide(storedMembersLayer));

    const outOfScope = await boundary.run(Effect.result(getMe(["111"])));

    expect(Result.isFailure(outOfScope)).toBe(true);

    if (Result.isFailure(outOfScope)) {
      expect(applicationErrorStatusOrUndefined(outOfScope.failure.cause)).toBe(
        404,
      );
    }

    expect(await boundary.run(getMe(["222"]))).toMatchObject({
      guildId: "222",
    });
  } finally {
    await boundary.dispose();
  }
});

test("a stored member carries only its own Organization's roles, highest position first", async () => {
  const boundary = await createDatabaseBoundary();

  try {
    await boundary.run(
      boundary.database
        .insert(guildTable)
        .values(
          ["guild-1", "guild-2", "guild-3"].map((id) =>
            createGuildFixture({ id }),
          ),
        ),
    );
    await boundary.run(
      boundary.database.insert(roleTable).values(
        [
          { id: "low", guildId: "guild-1", position: 1 },
          { id: "high", guildId: "guild-1", position: 3 },
          { id: "middle", guildId: "guild-1", position: 2 },
          { id: "unassigned", guildId: "guild-1", position: 4 },
          { id: "foreign", guildId: "guild-2", position: 5 },
        ].map((role) => ({ ...role, name: role.id, updatedAt: fixedNow })),
      ),
    );
    await boundary.run(
      boundary.database.insert(memberTable).values([
        createMemberFixture({ id: 1, userId: "discord-1", guildId: "guild-1" }),
        createMemberFixture({
          id: 2,
          userId: "discord-1",
          guildId: "guild-2",
          active: false,
        }),
        createMemberFixture({ id: 3, userId: "discord-1", guildId: "guild-3" }),
        createMemberFixture({ id: 4, userId: "discord-2", guildId: "guild-1" }),
      ]),
    );
    await boundary.run(
      boundary.database.insert(memberToRoleTable).values([
        { A: 1, B: "low" },
        { A: 1, B: "high" },
        { A: 1, B: "middle" },
        { A: 2, B: "foreign" },
        { A: 4, B: "unassigned" },
      ]),
    );

    const stored = (guildId: string) =>
      boundary.run(
        Effect.gen(function* () {
          const members = yield* MembersData;
          const member = yield* members.findStoredMember("discord-1", guildId);

          return (
            member && {
              id: member.id,
              active: member.active,
              roles: member.roles.map(({ id }) => id),
            }
          );
        }).pipe(Effect.provide(storedMembersLayer)),
      );

    expect(await stored("guild-1")).toEqual({
      id: 1,
      active: true,
      roles: ["high", "middle", "low"],
    });
    expect(await stored("guild-2")).toEqual({
      id: 2,
      active: false,
      roles: ["foreign"],
    });
    expect(await stored("guild-3")).toEqual({ id: 3, active: true, roles: [] });
    expect(await stored("guild-4")).toBeNull();
  } finally {
    await boundary.dispose();
  }
});

test.each([
  {
    origin: new DependencyUnavailableError({
      code: "AUTH_SERVICE_UNAVAILABLE",
      retryAfterMs: 60_000,
    }),
    status: 503,
  },
  { origin: new AuthenticationRequiredError(), status: undefined },
])(
  "a manual refresh reports $origin.kind behind the member's Discord account as $status",
  async ({ origin, status }) => {
    const boundary = await createDatabaseBoundary();

    try {
      await boundary.run(
        boundary.database.insert(guildTable).values(createGuildFixture()),
      );
      await boundary.run(
        boundary.database.insert(memberTable).values(
          createMemberFixture({
            userId: "discord-1",
            globalUserId: "user-1",
          }),
        ),
      );

      const membersLayer = makeMembersDataLayer(
        {
          refreshGuildMember: () =>
            Effect.fail(
              new OperationError({
                operation: "members.refresh.withinBudget",
                cause: new OperationError({
                  operation: "members.sync.discord",
                  cause: origin,
                }),
              }),
            ),
          recordStaleUse: () => Effect.void,
          enqueueBulkRefresh: () => Effect.void,
          publishRefreshJobUpdate: () => Effect.void,
          deliverMemberChanges: () => Effect.void,
        },
        RuntimeEnvironment.LOCAL,
      );

      const failure = await boundary.run(
        Effect.flip(
          Effect.gen(function* () {
            const members = yield* MembersData;

            return yield* members.refreshMember("guild-1", "discord-1");
          }).pipe(Effect.provide(membersLayer)),
        ),
      );

      expect(applicationErrorStatusOrUndefined(failure.cause)).toBe(status);
    } finally {
      await boundary.dispose();
    }
  },
);
