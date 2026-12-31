import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  setSystemTime,
} from "bun:test";
import type { ApiDatabaseValue } from "../src/database/drizzle/database.js";
import type { RedisService } from "#src/redis/redis.service";
import { Effect } from "effect";
import { and, count, eq } from "drizzle-orm";
import { TEST_RPC_TOKEN } from "@lootlog/rpc/testing";
import { reservationTable } from "../src/database/drizzle/reservation.schema.js";
import { getCompleteUserGuildsCacheKey } from "#src/discord/discord-cache.util";
import { itemSnapshotTable } from "../src/database/drizzle/loot.schema.js";
import {
  notificationJobTable,
  notificationRuleTable,
  notificationTargetTable,
  watchedItemTable,
} from "../src/database/drizzle/notification.schema.js";
import {
  authorizedGuildId,
  caller,
  forbiddenGuildId,
  headers,
  makeHttpBoundaryFixture,
  world,
} from "./http-boundary-fixtures.js";
import { createNotificationRuleFixture } from "./notification-fixtures.js";

const fixedNow = new Date("2026-12-01T12:00:00.000Z");

beforeEach(() => setSystemTime(fixedNow));

afterEach(() => setSystemTime());

const fixture = makeHttpBoundaryFixture();

const { boundary, request, databaseRuntime, publishedMessages } = fixture;

let database: ApiDatabaseValue;

let redis: RedisService;

describe("API HTTP boundary notifications", () => {
  beforeAll(async () => {
    ({ database, redis } = await fixture.connect());
  });

  beforeEach(fixture.reset);

  afterAll(fixture.close);

  const createDmTarget = (externalId: string) =>
    database.insert(notificationTargetTable).values({
      ownerType: "USER",
      ownerId: caller.discordId,
      provider: "DISCORD",
      targetType: "DM",
      externalId,
      updatedAt: fixedNow,
    });

  it("resolves notification senders from member summaries using Discord IDs", async () => {
    const notification = await request("/messaging", {
      method: "POST",
      body: JSON.stringify({
        guildIds: [authorizedGuildId],
        world,
        message: "Hej",
      }),
    });

    expect(notification.status).toBe(201);

    const event = publishedMessages.find(
      ({ routingKey }) => routingKey === "guilds.notifications.send",
    );

    if (!event) throw new Error("Notification was not published");

    const payload: unknown = JSON.parse(
      new TextDecoder().decode(event.content),
    );

    expect(payload).toEqual(
      expect.objectContaining({ discordId: caller.discordId }),
    );

    const expectSenderSummary = async () => {
      const response = await request(
        `/guilds/${authorizedGuildId}/members/summary`,
      );

      expect(response.status).toBe(200);
      const members = await response.json();
      expect(members).toEqual([
        expect.objectContaining({
          userId: caller.discordId,
          name: "Authorized member",
        }),
      ]);
    };

    await expectSenderSummary();
    await expectSenderSummary();
  });

  it("books Discord reservations when the automatic DM cannot run and schedules it when possible", async () => {
    const at = (minutes: number) =>
      new Date(fixedNow.getTime() + minutes * 60_000).toISOString();

    const slot = (offset: number) => ({
      startsAt: at(offset),
      endsAt: at(offset + 60),
    });

    const book = (offset: number) =>
      fixture.callRpc(TEST_RPC_TOKEN, (client) =>
        client.createGuildReservation({
          ...caller,
          guildId: authorizedGuildId,
          spotId: "titan-a",
          ...slot(offset),
        }),
      );

    const bookOnWeb = (offset: number, reminderMinutesBefore?: number) =>
      request(
        `/guilds/${authorizedGuildId}/reservation-spots/titan-b/reservations`,
        {
          method: "POST",
          body: JSON.stringify({ ...slot(offset), reminderMinutesBefore }),
        },
      );

    await databaseRuntime.runPromise(
      database
        .delete(notificationTargetTable)
        .where(
          and(
            eq(notificationTargetTable.ownerType, "USER"),
            eq(notificationTargetTable.ownerId, caller.discordId),
            eq(notificationTargetTable.targetType, "DM"),
          ),
        ),
    );

    for (const [offset, code] of [
      [15, "REMINDER_TIME_ELAPSED"],
      [90, "DM_TARGET_REQUIRED"],
    ] as const) {
      const explicit = await bookOnWeb(offset, 15);

      expect(explicit.status).toBe(422);
      expect(await explicit.json()).toMatchObject({ code });
    }

    const missingTarget = await book(90);
    await databaseRuntime.runPromise(createDmTarget("reservation-dm"));

    const due = await book(15);
    const later = await book(180);

    const ordinary = await bookOnWeb(270);

    expect(ordinary.status).toBe(201);
    expect(await ordinary.json()).toMatchObject({
      reminderMinutesBefore: null,
    });

    expect(
      await databaseRuntime.runPromise(
        database
          .select({
            id: reservationTable.id,
            reminder: reservationTable.reminderMinutesBefore,
          })
          .from(reservationTable)
          .where(eq(reservationTable.spotId, "titan-a"))
          .orderBy(reservationTable.startsAt),
      ),
    ).toEqual([
      { id: due.id, reminder: null },
      { id: missingTarget.id, reminder: null },
      { id: later.id, reminder: 15 },
    ]);

    expect(
      await databaseRuntime.runPromise(
        database
          .select({
            reservation: notificationJobTable.sourceEntityId,
            scheduledFor: notificationJobTable.scheduledFor,
          })
          .from(notificationJobTable)
          .where(eq(notificationJobTable.sourceEntityType, "reservation")),
      ),
    ).toEqual([
      { reservation: String(later.id), scheduledFor: new Date(at(165)) },
    ]);
  });

  it("returns watched item snapshots after create, quick-add and retry", async () => {
    const seedDiscordGuilds = () =>
      Effect.runPromise(
        redis.set(
          getCompleteUserGuildsCacheKey(caller),
          JSON.stringify({
            guilds: [
              { id: authorizedGuildId, name: "Authorized Organization" },
            ],
            fetchedAt: fixedNow.getTime(),
          }),
          60,
        ),
      );

    const itemId = 990001;
    await databaseRuntime.runPromise(
      Effect.gen(function* () {
        yield* createDmTarget("watched-item-test-dm");
        yield* database.insert(itemSnapshotTable).values({
          gameVersion: "pl",
          itemId,
          statsHash: "watched-item-test",
          name: "Watched item",
          icon: "item.png",
          statRaw: "lvl=80",
          statsSnapshot: {},
        });
      }),
    );

    for (const [path, scope, expectedSnapshot] of [
      ["/quick-add", { guildId: authorizedGuildId }, null],
      [
        "",
        { guildIds: [authorizedGuildId] },
        { name: "Watched item", icon: "item.png" },
      ],
      [
        "/quick-add",
        { guildId: authorizedGuildId },
        { name: "Watched item", icon: "item.png" },
      ],
    ] as const) {
      await seedDiscordGuilds();

      const response = await request(
        `/users/@me/notifications/watched-items${path}`,
        {
          method: "POST",
          body: JSON.stringify({
            itemId,
            itemName:
              expectedSnapshot === null ? "No snapshot" : "Watched item",
            world,
            ...scope,
          }),
        },
      );

      expect(response.status).toBe(201);
      expect(await response.json()).toMatchObject({
        itemId,
        itemSnapshot: expectedSnapshot,
      });
    }

    expect(
      await databaseRuntime.runPromise(
        database.select({ value: count() }).from(watchedItemTable),
      ),
    ).toEqual([{ value: 1 }]);
    const listed = await request("/users/@me/notifications/watched-items");
    expect(listed.status).toBe(200);
    expect(await listed.json()).toMatchObject([
      { itemId, itemSnapshot: { name: "Watched item" } },
    ]);
  });

  it("returns every stored filter of a notification rule, so saving the form keeps them", async () => {
    const filters = {
      npcLevelMin: 100,
      npcLevelMax: 200,
      rarities: ["LEGENDARY"],
      npcTypes: ["HERO"],
      createThread: true,
    };

    await databaseRuntime.runPromise(
      database.insert(notificationRuleTable).values(
        createNotificationRuleFixture({
          ownerType: "GUILD",
          ownerId: authorizedGuildId,
          guildId: authorizedGuildId,
          triggerType: "GUILD_LOOT_DROPPED",
          world,
          filters,
        }),
      ),
    );

    const listed = await request(
      `/guilds/${authorizedGuildId}/notifications/rules`,
    );

    expect(listed.status).toBe(200);
    expect((await listed.json()).items[0].filters).toEqual(filters);
  });

  it("enforces Organization access for events and notifications", async () => {
    const responses = await Promise.all([
      request(`/guilds/${authorizedGuildId}/events`),
      request(`/guilds/${forbiddenGuildId}/events`),
      request(`/guilds/${authorizedGuildId}/notifications/targets`),
      request(`/guilds/${forbiddenGuildId}/notifications/targets`),
      request("/users/@me/notifications/targets"),
      boundary.handler(
        new Request("http://api.test/users/@me/notifications/targets", {
          headers: { authorization: headers.authorization },
        }),
      ),
    ]);

    expect(responses.map(({ status }) => status)).toEqual([
      200, 403, 200, 403, 200, 401,
    ]);
  });
});
