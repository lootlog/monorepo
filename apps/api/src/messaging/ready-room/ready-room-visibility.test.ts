import { afterEach, beforeEach, expect, it, setSystemTime } from "bun:test";
import { Effect } from "effect";
import { Capability } from "@lootlog/schema/permissions";
import { createDatabaseBoundary } from "../../../test/database-fixtures.js";
import {
  createGuildFixture,
  createMemberFixture,
} from "../../../test/organization-fixtures.js";
import {
  guildTable,
  memberTable,
  memberToRoleTable,
  roleTable,
} from "#src/database/drizzle/organization.schema";
import type { ReadyRoomAggregate } from "./ready-room.types.js";
import { readyRoomSourceVisibility } from "./ready-room-visibility.js";

const fixedNow = new Date("2026-12-01T12:00:00.000Z");

beforeEach(() => setSystemTime(fixedNow));

afterEach(() => setSystemTime());

let dispose = async () => {};

afterEach(async () => dispose());

it("filters Organization, NPC tier, and level boundaries before exposing a gathering", async () => {
  const boundary = await createDatabaseBoundary();
  dispose = () => boundary.dispose();
  const database = boundary.database;
  await boundary.run(
    database
      .insert(guildTable)
      .values(createGuildFixture({ id: "org", ownerId: "owner" })),
  );
  await boundary.run(
    database.insert(memberTable).values(
      createMemberFixture({
        id: 1,
        guildId: "org",
        userId: "member",
        globalUserId: "user",
      }),
    ),
  );
  await boundary.run(
    database.insert(roleTable).values({
      id: "role",
      guildId: "org",
      name: "role",
      updatedAt: fixedNow,
      permissions: [
        Capability.LOOTLOG_CHAT_READ,
        Capability.LOOTLOG_CHAT_HEROES_READ,
        Capability.LOOTLOG_NOTIFICATIONS_SEND,
      ],
      lvlRangeFrom: 100,
      lvlRangeTo: 200,
    }),
  );
  await boundary.run(
    database.insert(memberToRoleTable).values({ A: 1, B: "role" }),
  );

  const visible = await boundary.run(
    readyRoomSourceVisibility(database, "member", ["org"]),
  );

  const room: ReadyRoomAggregate = {
    schemaVersion: 3,
    notificationId: "room",
    organizerDiscordId: "owner",
    organizerCharacter: {
      accountId: "1",
      characterId: "2",
      nick: "hero",
      lvl: 100,
      prof: "w",
      icon: "icon",
    },
    guildIds: ["org", "hidden"],
    world: "Test",
    status: "ACTIVE",
    revision: 1,
    createdAt: fixedNow.toISOString(),
    updatedAt: fixedNow.toISOString(),
    expiresAt: new Date(fixedNow.getTime() + 60000).toISOString(),
    participants: {},
    npc: { name: "NPC", location: "map", lvl: 150, type: "HERO" },
  };

  expect(visible(room)).toEqual(["org"]);
  expect(
    visible({
      ...room,
      npc: { ...room.npc, name: "NPC", location: "map", lvl: 99, type: "HERO" },
    }),
  ).toEqual([]);
  expect(
    visible({
      ...room,
      npc: { name: "NPC", location: "map", lvl: 150, type: "TITAN" },
    }),
  ).toEqual([]);
  expect(
    visible({
      ...room,
      organizerDiscordId: "member",
      npc: { name: "NPC", location: "map", lvl: 0, type: "TITAN" },
    }),
  ).toEqual(["org"]);
  expect(
    visible({
      ...room,
      npc: { name: "NPC", location: "map", lvl: 150, type: "NOT_AN_NPC_TYPE" },
    }),
  ).toEqual([]);
  expect(
    await boundary.run(
      readyRoomSourceVisibility(database, "outsider", ["org"]).pipe(
        Effect.map((check) => check(room)),
      ),
    ),
  ).toEqual([]);
});
