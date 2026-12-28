import {
  afterAll,
  beforeAll,
  beforeEach,
  setSystemTime,
  expect,
  it,
} from "bun:test";
import type { ApiDatabaseValue } from "#src/database/drizzle/database";
import { Effect, Schema } from "effect";
import {
  HeroRunResponse,
  type StartHeroRunRequest,
  type FinishHeroRunRequest,
  type VisitHeroRunMapRequest,
} from "#src/contracts/hero-runs/schemas";
import {
  memberTable,
  memberToRoleTable,
} from "#src/database/drizzle/organization.schema";
import { userCharactersLootlogSettingsTable } from "#src/database/drizzle/user.schema";
import { worldMapTable } from "#src/database/drizzle/world-map.schema";
import {
  authorizedGuildId,
  caller,
  makeHttpBoundaryFixture,
  world,
} from "./http-boundary-fixtures.js";

const fixedNow = new Date("2026-12-01T12:00:00.000Z");

let database: ApiDatabaseValue;

const fixture = makeHttpBoundaryFixture();

const { request, publishedMessages } = fixture;

const path = `/guilds/${authorizedGuildId}/hero-runs`;

const heroName = "Mietek Żul";

const character = { accountId: "1", characterId: "2" };

const partner = {
  "x-auth-user-id": "partner",
  "x-auth-discord-id": "discord-partner",
};

const mapIds = Array.from({ length: 32 }, (_, i) => i + 1);

beforeAll(async () => {
  setSystemTime(fixedNow);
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
              { name: heroName, lvl: 25, kind: "HERO" as const, pos: [[1, 1]] },
            ],
          },
        })),
      );
      yield* database.insert(userCharactersLootlogSettingsTable).values({
        ...character,
        userId: caller.discordId,
        catchingGuildIds: [authorizedGuildId],
        updatedAt: fixedNow,
      });
    }),
  );
});

beforeEach(async () => {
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
          lastDiscordSyncAt: fixedNow,
          updatedAt: fixedNow,
        })
        .returning();

      if (!member) throw new Error("Missing partner");
      yield* database
        .insert(memberToRoleTable)
        .values({ A: member.id, B: "timer-maintainer" });
    }),
  );
});

afterAll(async () => {
  setSystemTime();
  await fixture.close();
});

const post = async (
  suffix: string,
  payload:
    | StartHeroRunRequest
    | FinishHeroRunRequest
    | typeof VisitHeroRunMapRequest.Type,
  headers?: typeof partner,
) => {
  const response = await request(path + suffix, {
    method: "POST",
    body: JSON.stringify(payload),
    ...(headers && { headers }),
  });

  expect(response.status).toBe(200);

  return Schema.decodeUnknownSync(HeroRunResponse)(await response.json());
};

const expectPublished = (run: HeroRunResponse) => {
  const message = publishedMessages.findLast(
    ({ routingKey }) => routingKey === "guilds.hero-runs.update",
  );

  if (!message) throw new Error("Hero run was not published");
  expect(JSON.parse(new TextDecoder().decode(message.content))).toEqual(run);
};

const visitorsByMap = (run: HeroRunResponse) =>
  Object.fromEntries(
    run.maps.map(({ mapId, visitedById }) => [mapId, visitedById]),
  );

it("shows a manual runner to a teammate before any map has been checked", async () => {
  const manual = await post("", { world: "fobos", heroName });
  expect(manual.members).toMatchObject([
    { member: { userId: caller.userId }, leftAt: null },
  ]);
  expect(
    manual.maps.filter(
      ({ visitedAt, visitedById }) =>
        visitedAt === null && visitedById === null,
    ),
  ).toHaveLength(32);
  expectPublished(manual);
  const board = await request(path + "?world=fobos", { headers: partner });
  expect(await board.json()).toEqual([manual]);
});

it("publishes the shared automatic search and keeps the first visitor when a teammate finishes 31/32", async () => {
  const started = await post("", {
    world,
    heroName,
    detection: { ...character, mapIds: [1, 2] },
  });

  const runner = started.members.find(
    ({ member }) => member.userId === caller.userId,
  );

  if (!runner) throw new Error("Missing automatic runner");
  const firstVisitor = runner.member.memberId;
  expect(visitorsByMap(started)).toEqual(
    Object.fromEntries(mapIds.map((id) => [id, id <= 2 ? firstVisitor : null])),
  );
  expectPublished(started);
  const board = await request(path + `?world=${world}`, { headers: partner });
  expect(await board.json()).toEqual([started]);
  const visits = `/${started.id}/visits`;

  for (const mapId of mapIds.slice(2, -1)) await post(visits, { mapId });

  const paused = await post(`/${started.id}/finish`, {
    outcome: "INTERRUPTED",
  });

  expect(paused.outcome).toBe("INTERRUPTED");
  expect(paused.revision).toBeGreaterThan(started.revision);
  expect(
    paused.maps.filter(({ visitedAt }) => visitedAt !== null),
  ).toHaveLength(31);
  expectPublished(paused);
  const resumed = await post("", { world, heroName }, partner);
  expect(resumed.id).toBe(started.id);
  expect(resumed.revision).toBeGreaterThan(paused.revision);
  expectPublished(resumed);

  const teammate = resumed.members.find(
    ({ member }) => member.userId === partner["x-auth-user-id"],
  );

  if (!teammate) throw new Error("Missing teammate");
  const completed = await post(visits, { mapId: 32 }, partner);
  expect(completed.outcome).toBe("EMPTY");
  expect(completed.revision).toBeGreaterThan(resumed.revision);
  expect(visitorsByMap(completed)).toEqual(
    Object.fromEntries(
      mapIds.map((id) => [
        id,
        id === 32 ? teammate.member.memberId : firstVisitor,
      ]),
    ),
  );
  expectPublished(completed);
  const history = await request(path + `/history?world=${world}`);
  expect(await history.json()).toEqual([completed]);
});
