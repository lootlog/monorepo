import { expect, test } from "bun:test";
import { RedisError } from "effect/persistence/Redis";
import { MessagingError } from "@lootlog/messaging";
import { Effect } from "effect";
import { Capability } from "@lootlog/schema/permissions";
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
import { selectAccessibleGuilds } from "#src/members/member-access-query";
import { makeMemberDelivery } from "#src/members/member-delivery.operations";
import { makeMemberStore } from "#src/members/member.repository";
import { makeGuildLifecycle } from "./guild-lifecycle.operations.js";

test("Discord role revocation and deletion rebalance only active holders, survive failed delivery, and ignore cosmetic edits", async () => {
  const boundary = await createDatabaseBoundary();

  try {
    await boundary.run(
      boundary.database
        .insert(guildTable)
        .values([
          createGuildFixture(),
          createGuildFixture({ id: "other-guild" }),
        ]),
    );
    await boundary.run(
      boundary.database.insert(memberTable).values([
        createMemberFixture({
          userId: "discord-1",
          globalUserId: "user-1",
          active: true,
        }),
        createMemberFixture({
          id: 2,
          userId: "other-discord",
          globalUserId: "other-user",
          guildId: "other-guild",
        }),
      ]),
    );
    await boundary.run(
      boundary.database.insert(roleTable).values({
        id: "role-1",
        guildId: "guild-1",
        name: "Admin",
        permissions: [Capability.ADMIN, Capability.LOOTLOG_ACCESS],
        updatedAt: new Date(0),
      }),
    );
    await boundary.run(
      boundary.database.insert(memberToRoleTable).values({ A: 1, B: "role-1" }),
    );
    const invalidated = new Set<string>();
    const delivered: string[] = [];
    let failInvalidation = true;
    let failDelivery = false;

    const delivery = makeMemberDelivery(makeMemberStore(boundary.database), {
      clearMemberCaches: () => Effect.void,
      publishMemberRemoved: () => Effect.void,
      invalidateMember: ({ discordId }) =>
        failInvalidation
          ? Effect.fail(new RedisError({ cause: "cache unavailable" }))
          : Effect.sync(() => {
              invalidated.add(discordId);
            }),
      publishMemberUpdated: ({ discordId }) =>
        Effect.gen(function* () {
          expect(invalidated.has(discordId)).toBe(true);

          if (failDelivery)
            return yield* new MessagingError({
              operation: "publish",
              message: "broker unavailable",
              cause: undefined,
            });

          expect(
            yield* selectAccessibleGuilds(boundary.database, discordId).pipe(
              Effect.orDie,
            ),
          ).toEqual([]);
          delivered.push(discordId);
        }),
    });

    const lifecycle = makeGuildLifecycle(boundary.database, {
      invalidateUserGuildPermissions: () => Effect.void,
      clearCacheKey: () => Effect.void,
      clearCachePattern: () => Effect.void,
      deliverMemberChanges: delivery.deliverAll,
    });

    const role = {
      guildId: "guild-1",
      id: "role-1",
      name: "Member",
      color: 0,
      position: 0,
      admin: false,
    };

    await expect(
      boundary.run(lifecycle.upsertRole(role)),
    ).rejects.toBeInstanceOf(RedisError);
    failInvalidation = false;
    await boundary.run(lifecycle.upsertRole(role));
    expect(delivered).toEqual([]);
    await boundary.run(delivery.dispatchPending());
    expect(delivered).toEqual(["discord-1"]);
    expect(invalidated.has("other-discord")).toBe(false);

    delivered.length = 0;
    invalidated.clear();
    await boundary.run(
      lifecycle.upsertRole({ ...role, name: "Renamed", color: 0xff0000 }),
    );
    await boundary.run(delivery.dispatchPending());
    expect(delivered).toEqual([]);
    expect(invalidated.size).toBe(0);

    await boundary.run(lifecycle.deleteRole(role));
    await boundary.run(delivery.dispatchPending());
    expect(delivered).toEqual([]);

    await boundary.run(
      boundary.database.insert(roleTable).values({
        id: "role-2",
        guildId: "guild-1",
        name: "Reader",
        permissions: [Capability.LOOTLOG_ACCESS],
        updatedAt: new Date(0),
      }),
    );
    await boundary.run(
      boundary.database.insert(memberToRoleTable).values({ A: 1, B: "role-2" }),
    );
    const reader = { ...role, id: "role-2", name: "Reader" };
    failDelivery = true;
    await expect(boundary.run(lifecycle.deleteRole(reader))).rejects.toThrow(
      "broker unavailable",
    );
    failDelivery = false;
    await boundary.run(delivery.dispatchPending());
    expect(delivered).toEqual(["discord-1"]);
  } finally {
    await boundary.dispose();
  }
});

test("a role edited on Discord keeps the administrator access granted in Lootlog until Discord revokes it", async () => {
  const boundary = await createDatabaseBoundary();

  try {
    const granted = [Capability.ADMIN, Capability.LOOTLOG_ACCESS];

    await boundary.run(
      boundary.database.insert(guildTable).values(createGuildFixture()),
    );
    await boundary.run(
      boundary.database.insert(roleTable).values({
        id: "role-1",
        guildId: "guild-1",
        name: "Officer",
        permissions: granted,
        updatedAt: new Date(0),
      }),
    );

    const lifecycle = makeGuildLifecycle(boundary.database, {
      invalidateUserGuildPermissions: () => Effect.void,
      clearCacheKey: () => Effect.void,
      clearCachePattern: () => Effect.void,
      deliverMemberChanges: () => Effect.void,
    });

    const edited = {
      guildId: "guild-1",
      id: "role-1",
      name: "Renamed",
      color: 0xff0000,
      position: 3,
      admin: false,
    };

    const storedRole = async () =>
      (
        await boundary.run(
          boundary.database
            .select({
              name: roleTable.name,
              permissions: roleTable.permissions,
            })
            .from(roleTable),
        )
      )[0];

    await boundary.run(
      lifecycle.upsertRole({ ...edited, previousAdmin: false }),
    );
    expect(await storedRole()).toEqual({
      name: "Renamed",
      permissions: granted,
    });

    await boundary.run(
      lifecycle.upsertRole({ ...edited, previousAdmin: true }),
    );
    expect(await storedRole()).toEqual({ name: "Renamed", permissions: [] });
  } finally {
    await boundary.dispose();
  }
});

test("Organization removal revokes members through the outbox and the owner's aggregate projection", async () => {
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
    await boundary.run(
      boundary.database.insert(roleTable).values({
        id: "role-1",
        guildId: "guild-1",
        name: "Reader",
        permissions: [Capability.LOOTLOG_ACCESS],
        updatedAt: new Date(0),
      }),
    );
    await boundary.run(
      boundary.database.insert(memberToRoleTable).values({ A: 1, B: "role-1" }),
    );
    let failInvalidation = true;
    const delivered: string[] = [];
    const invalidatedOwners: string[] = [];

    const delivery = makeMemberDelivery(makeMemberStore(boundary.database), {
      clearMemberCaches: () =>
        failInvalidation
          ? Effect.fail(new RedisError({ cause: "cache unavailable" }))
          : Effect.void,
      publishMemberRemoved: ({ discordId, globalUserId }) =>
        Effect.gen(function* () {
          expect(
            yield* selectAccessibleGuilds(boundary.database, discordId).pipe(
              Effect.orDie,
            ),
          ).toEqual([]);
          delivered.push(globalUserId);
        }),
      invalidateMember: () => Effect.void,
      publishMemberUpdated: () => Effect.void,
    });

    const lifecycle = makeGuildLifecycle(boundary.database, {
      invalidateUserGuildPermissions: (discordId) =>
        Effect.sync(() => {
          invalidatedOwners.push(discordId);
        }),
      clearCacheKey: () => Effect.void,
      clearCachePattern: () => Effect.void,
      deliverMemberChanges: delivery.deliverAll,
    });

    const removeGuild = () =>
      boundary.run(lifecycle.deleteGuild({ guildId: "guild-1" }));

    await expect(removeGuild()).rejects.toBeInstanceOf(RedisError);
    expect(delivered).toEqual([]);
    failInvalidation = false;
    await removeGuild();
    await boundary.run(delivery.dispatchPending());
    expect(delivered).toEqual(["user-1"]);
    expect(invalidatedOwners).toEqual(["owner-1"]);
  } finally {
    await boundary.dispose();
  }
});
