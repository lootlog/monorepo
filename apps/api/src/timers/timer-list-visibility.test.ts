import { afterEach, beforeEach, expect, it, setSystemTime } from "bun:test";
import { eq, sql } from "drizzle-orm";
import { Effect } from "effect";
import { TestClock } from "effect/testing";
import {
  accessibleGuildsQuery,
  selectAccessibleGuilds,
} from "#src/members/member-access-query";
import { ForwardAuthIdentity } from "#src/runtime/auth/forward-auth-identity";
import { TIMER_TYPES } from "@lootlog/domain/npc-identity";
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
import { timerTable } from "#src/database/drizzle/timer.schema";
import { userSettingDocumentTable } from "#src/database/drizzle/user.schema";
import { createAccessPolicy } from "@lootlog/domain/access-policy";
import {
  makeAllTimerList,
  makeGuildHeroTimerList,
} from "./timer-list.data-layer.js";

const fixedNow = new Date("2026-12-01T12:00:00.000Z");

beforeEach(() => setSystemTime(fixedNow));

afterEach(() => setSystemTime());

it.each([Capability.ADMIN, Capability.LOOTLOG_TIMERS_READ])(
  "applies all-organization timer visibility for %s",
  async (permission) => {
    const boundary = await createDatabaseBoundary();

    try {
      const database = boundary.database;
      const now = new Date(fixedNow);
      await boundary.run(
        database.insert(guildTable).values([
          createGuildFixture({ id: "organization", ownerId: "other-user" }),
          createGuildFixture({
            id: "hidden-organization",
            ownerId: "other-user",
          }),
        ]),
      );
      await boundary.run(
        database.insert(memberTable).values(
          createMemberFixture({
            guildId: "organization",
            userId: "discord",
            globalUserId: "user",
          }),
        ),
      );
      await boundary.run(
        database.insert(roleTable).values({
          id: "role-1",
          guildId: "organization",
          name: "Role",
          permissions: [permission],
          lvlRangeFrom: 200,
          lvlRangeTo: 500,
          updatedAt: now,
        }),
      );
      await boundary.run(
        database.insert(memberToRoleTable).values({ A: 1, B: "role-1" }),
      );
      await boundary.run(
        database.insert(timerTable).values(
          ["organization", "hidden-organization"].map((guildId) => ({
            guildId,
            createdById: 1,
            npcId: 105,
            timerKey: "105:npc",
            world: "world",
            npc: { id: 105, lvl: 105, type: "HERO", name: "NPC" },
            minSpawnTime: now,
            maxSpawnTime: new Date(now.getTime() + 60_000),
            updatedAt: now,
          })),
        ),
      );

      const timers = await boundary.run(
        makeAllTimerList(database)({ userId: "user", discordId: "discord" }),
      );

      expect(timers.map((entry) => entry.npcId)).toEqual(
        permission === Capability.ADMIN ? [105] : [],
      );
      expect(timers.every((entry) => entry.guildId === "organization")).toBe(
        true,
      );
    } finally {
      await boundary.dispose();
    }
  },
);

it("keeps owner access, API-key scope, worlds and selected expired timers fresh across reads", async () => {
  const boundary = await createDatabaseBoundary();

  try {
    const { database } = boundary;
    const now = new Date(fixedNow);
    await boundary.run(
      database
        .insert(guildTable)
        .values([
          createGuildFixture({ id: "1", ownerId: "owner" }),
          createGuildFixture({ id: "2", ownerId: "owner" }),
          createGuildFixture({ id: "3", ownerId: "other" }),
        ]),
    );
    await boundary.run(
      database
        .insert(memberTable)
        .values(createMemberFixture({ guildId: "1" })),
    );
    await boundary.run(
      database.insert(timerTable).values(
        [
          {
            key: "active",
            guildId: "1",
            world: "world",
            expired: false,
            deleted: false,
          },
          {
            key: "expired",
            guildId: "1",
            world: "world",
            expired: true,
            deleted: false,
          },
          {
            key: "deleted",
            guildId: "1",
            world: "world",
            expired: false,
            deleted: true,
          },
          {
            key: "manual",
            guildId: "1",
            world: "world",
            expired: true,
            deleted: false,
          },
          {
            key: "unselected",
            guildId: "1",
            world: "world",
            expired: true,
            deleted: false,
          },
          {
            key: "other-world",
            guildId: "1",
            world: "other-world",
            expired: false,
            deleted: false,
          },
          {
            key: "other-organization",
            guildId: "2",
            world: "world",
            expired: false,
            deleted: false,
          },
          {
            key: "hidden-organization",
            guildId: "3",
            world: "world",
            expired: false,
            deleted: false,
          },
        ].map(({ key, guildId, world, expired, deleted }, index) => ({
          guildId,
          world,
          timerKey: key,
          npcId: index + 1,
          createdById: 1,
          npc: {
            id: index + 1,
            lvl: 200,
            type: "HERO",
            name: key,
            margonemType: key === "manual" ? TIMER_TYPES.CUSTOM_MANUAL : 1,
          },
          minSpawnTime: now,
          maxSpawnTime: new Date(now.getTime() + (expired ? -60_000 : 60_000)),
          deletedAt: deleted ? now : null,
          updatedAt: now,
        })),
      ),
    );
    await boundary.run(
      database.insert(userSettingDocumentTable).values({
        userId: "user",
        scopeId: "user",
        scopeType: "USER",
        domain: "timers",
        updatedAt: now,
        overrides: {
          alwaysVisibleExpiredTimers: {
            world: ["expired", "deleted", "manual", 7, null, {}],
          },
        },
      }),
    );
    const list = makeAllTimerList(database);
    const identity = { userId: "user", discordId: "owner" };

    const keys = async (world?: string) =>
      (await boundary.run(list(identity, world)))
        .map((timer) => timer.timerKey)
        .sort();

    expect(await keys("world")).toEqual([
      "active",
      "deleted",
      "expired",
      "other-organization",
    ]);
    expect(await keys()).toEqual([
      "active",
      "other-organization",
      "other-world",
    ]);
    expect(await keys("other-world")).toEqual(["other-world"]);
    expect(
      (await boundary.run(list({ ...identity, userId: "other-user" }, "world")))
        .map((timer) => timer.timerKey)
        .sort(),
    ).toEqual(["active", "other-organization"]);

    const scoped = (organizationIds: string[]) =>
      list(identity, "world").pipe(
        Effect.provideService(ForwardAuthIdentity, {
          ...identity,
          apiKey: {
            keyId: "key",
            organizationIds,
            mode: "read",
            personalData: false,
            expiresAt: null,
          },
        }),
      );

    expect(
      (await boundary.run(scoped(["2"]))).map((timer) => timer.timerKey),
    ).toEqual(["other-organization"]);
    expect(await boundary.run(scoped([]).pipe(Effect.result))).toMatchObject({
      failure: { kind: "forbidden", body: { code: "FORBIDDEN" } },
    });

    for (const organizationIds of [["2"], []]) {
      const allowed = await boundary.run(
        Effect.gen(function* () {
          const selection = yield* selectAccessibleGuilds(
            database,
            identity.discordId,
          );

          const accessible = database
            .$with("scoped_guilds")
            .as(
              yield* accessibleGuildsQuery(database, identity.discordId, [
                Capability.LOOTLOG_TIMERS_READ,
              ]),
            );

          const composed = yield* database
            .with(accessible)
            .select({ guild: { id: accessible.guild.id } })
            .from(accessible);

          return [selection, composed];
        }).pipe(
          Effect.provideService(ForwardAuthIdentity, {
            ...identity,
            apiKey: {
              keyId: "key",
              organizationIds,
              mode: "read",
              personalData: false,
              expiresAt: null,
            },
          }),
        ),
      );

      for (const guilds of allowed)
        expect(guilds.map(({ guild }) => guild.id)).toEqual(organizationIds);
    }

    expect(
      await boundary.run(
        list({ userId: "unknown", discordId: "unknown" }, "world").pipe(
          Effect.result,
        ),
      ),
    ).toMatchObject({
      failure: {
        kind: "forbidden",
        body: { code: "FORBIDDEN" },
      },
    });

    for (const overrides of [
      null,
      [],
      { alwaysVisibleExpiredTimers: null },
      { alwaysVisibleExpiredTimers: { world: "expired" } },
      { alwaysVisibleExpiredTimers: { world: { expired: true } } },
      { alwaysVisibleExpiredTimers: { world: [7, null, ["expired"], {}] } },
    ]) {
      await boundary.run(
        database.update(userSettingDocumentTable).set({
          overrides: overrides === null ? sql`'null'::jsonb` : overrides,
        }),
      );
      expect(await keys("world")).toEqual(["active", "other-organization"]);
    }

    expect(
      await boundary.run(
        Effect.gen(function* () {
          yield* TestClock.setTime(now.getTime() + 60_000);

          return yield* list(identity, "world");
        }).pipe(Effect.provide(TestClock.layer())),
      ),
    ).toEqual([]);

    await boundary.run(
      database
        .update(guildTable)
        .set({ active: false })
        .where(eq(guildTable.id, "1")),
    );
    expect(await keys("world")).toEqual(["other-organization"]);
    await boundary.run(
      database.delete(timerTable).where(eq(timerTable.guildId, "2")),
    );
    expect(await keys("world")).toEqual([]);
    await boundary.run(
      database
        .update(guildTable)
        .set({ ownerId: "other" })
        .where(eq(guildTable.id, "2")),
    );
    expect(
      await boundary.run(list(identity, "world").pipe(Effect.result)),
    ).toMatchObject({
      failure: {
        kind: "forbidden",
        body: { code: "FORBIDDEN" },
      },
    });
  } finally {
    await boundary.dispose();
  }
});

it("applies role and membership revocation on the next timer read without retaining a failed response", async () => {
  const boundary = await createDatabaseBoundary();

  try {
    const { database } = boundary;
    const now = new Date(fixedNow);
    await boundary.run(
      database
        .insert(guildTable)
        .values(createGuildFixture({ id: "1", ownerId: "other" })),
    );
    await boundary.run(
      database.insert(memberTable).values(
        createMemberFixture({
          guildId: "1",
          userId: "discord",
          globalUserId: "user",
        }),
      ),
    );
    await boundary.run(
      database.insert(roleTable).values([
        {
          id: "base",
          guildId: "1",
          name: "Base",
          permissions: [Capability.LOOTLOG_TIMERS_READ],
          lvlRangeFrom: 1,
          lvlRangeTo: 100,
          updatedAt: now,
        },
        {
          id: "heroes",
          guildId: "1",
          name: "Heroes",
          permissions: [Capability.LOOTLOG_TIMERS_HEROES_READ],
          lvlRangeFrom: 150,
          lvlRangeTo: 300,
          updatedAt: now,
        },
      ]),
    );
    await boundary.run(
      database.insert(memberToRoleTable).values([
        { A: 1, B: "base" },
        { A: 1, B: "heroes" },
      ]),
    );
    await boundary.run(
      database.insert(timerTable).values({
        guildId: "1",
        world: "world",
        timerKey: "hero",
        npcId: 1,
        createdById: 1,
        npc: { id: 1, lvl: 200, type: "HERO", name: "Hero" },
        minSpawnTime: now,
        maxSpawnTime: new Date(now.getTime() + 60_000),
        updatedAt: now,
      }),
    );
    const list = makeAllTimerList(database);

    const read = () =>
      boundary.run(list({ userId: "user", discordId: "discord" }, "world"));

    expect(await read()).toHaveLength(1);
    await boundary.run(
      database
        .update(roleTable)
        .set({ lvlRangeTo: 199 })
        .where(eq(roleTable.id, "heroes")),
    );
    expect(await read()).toEqual([]);
    await boundary.run(
      database
        .update(roleTable)
        .set({ lvlRangeTo: 300 })
        .where(eq(roleTable.id, "heroes")),
    );
    expect(await read()).toHaveLength(1);
    await boundary.run(
      database
        .delete(memberToRoleTable)
        .where(eq(memberToRoleTable.B, "heroes")),
    );
    expect(await read()).toEqual([]);
    await boundary.run(database.update(memberTable).set({ active: false }));
    await expect(read()).rejects.toMatchObject({
      kind: "forbidden",
      body: { code: "FORBIDDEN" },
    });
    await boundary.run(database.update(memberTable).set({ active: true }));
    expect(await read()).toEqual([]);
    await boundary.run(
      database.update(memberTable).set({ globalUserId: null }),
    );
    await expect(read()).rejects.toMatchObject({
      kind: "forbidden",
      body: { code: "FORBIDDEN" },
    });
  } finally {
    await boundary.dispose();
  }
});

it("lists the latest hero timers of one world, ended ones included, within the reader's roles", async () => {
  const boundary = await createDatabaseBoundary();

  try {
    const { database } = boundary;
    const now = new Date(fixedNow);
    const guild = createGuildFixture({ id: "organization", ownerId: "other" });
    await boundary.run(
      database
        .insert(guildTable)
        .values([guild, createGuildFixture({ id: "other", ownerId: "other" })]),
    );

    const [member] = await boundary.run(
      database
        .insert(memberTable)
        .values(createMemberFixture({ guildId: "organization" }))
        .returning(),
    );

    const roles = await boundary.run(
      database
        .insert(roleTable)
        .values({
          id: "reader",
          guildId: "organization",
          name: "Reader",
          lvlRangeFrom: 1,
          lvlRangeTo: 300,
          permissions: [
            Capability.LOOTLOG_TIMERS_READ,
            Capability.LOOTLOG_TIMERS_HEROES_READ,
          ],
          updatedAt: now,
        })
        .returning(),
    );

    await boundary.run(
      database.insert(timerTable).values(
        [
          { key: "expired", type: "HERO", ended: "expired" },
          { key: "deleted", type: "HERO", ended: "deleted" },
          { key: "active", type: "EVENT_HERO" },
          { key: "lowercase", type: "hero", ended: "expired" },
          { key: "elite", type: "ELITE2", ended: "expired" },
          { key: "above-range", type: "HERO", lvl: 400 },
          { key: "other-world", type: "HERO", world: "other-world" },
          { key: "other-organization", type: "HERO", guildId: "other" },
        ].map(
          (
            {
              key,
              type,
              ended,
              lvl = 200,
              world = "world",
              guildId = "organization",
            },
            index,
          ) => ({
            guildId,
            world,
            timerKey: key,
            npcId: index + 1,
            createdById: member?.id ?? 1,
            npc: { id: index + 1, lvl, type, name: key },
            minSpawnTime: new Date(now.getTime() - 120_000),
            maxSpawnTime: new Date(
              now.getTime() + (ended === "expired" ? -60_000 : 60_000),
            ),
            deletedAt: ended === "deleted" ? now : null,
            updatedAt: now,
          }),
        ),
      ),
    );

    const timers = await boundary.run(
      makeGuildHeroTimerList(database)(
        {
          guild,
          userId: "user",
          discordId: member?.userId ?? "",
          roles,
          accessPolicy: createAccessPolicy({
            capabilities: roles.flatMap((role) => role.permissions),
          }),
        },
        "world",
      ),
    );

    expect(timers.map((timer) => timer.timerKey).sort()).toEqual([
      "active",
      "deleted",
      "expired",
      "lowercase",
    ]);
  } finally {
    await boundary.dispose();
  }
});
