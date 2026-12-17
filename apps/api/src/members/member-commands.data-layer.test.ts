import { afterEach, beforeEach, expect, setSystemTime, test } from "bun:test";
import { RedisError } from "effect/persistence/Redis";
import { MessagingError } from "@lootlog/messaging";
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
} from "#src/database/drizzle/organization.schema";
import { ErrorKey } from "./error-key.js";
import { makeMemberDelivery } from "./member-delivery.operations.js";
import { makeMemberStore } from "./member.repository.js";
import {
  applicationErrorStatusOrUndefined,
  InvalidRequestError,
} from "@lootlog/protocol/http/errors";
import { makeMembersDataLayer } from "./member-commands.data-layer.js";
import { MembersData } from "./members-data.js";

const fixedNow = new Date("2026-12-01T12:00:00.000Z");

beforeEach(() => setSystemTime(fixedNow));

afterEach(() => setSystemTime());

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

    const membersLayer = makeMembersDataLayer(
      {
        refreshGuildMember: () => Effect.die("Unexpected refresh"),
        recordStaleUse: () => Effect.void,
        enqueueBulkRefresh: () => Effect.void,
        publishRefreshJobUpdate: () => Effect.void,
        deliverMemberChanges: () => Effect.void,
      },
      RuntimeEnvironment.LOCAL,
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
      }).pipe(Effect.provide(membersLayer));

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
