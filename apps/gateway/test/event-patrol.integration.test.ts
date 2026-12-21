import { describe, expect, test } from "bun:test";
import { Capability } from "@lootlog/schema/permissions";
import { Effect } from "effect";
import type { PatrolRequest } from "@lootlog/protocol/realtime";
import {
  createPatrolRoute,
  releasePatrolLeases,
} from "#src/realtime/event-patrol";
import { membership } from "./realtime-fixtures.js";
import { useDragonfly } from "./dragonfly-fixtures.js";
import {
  makeConfiguration,
  makeSocket,
  openStore,
} from "./realtime-redis-fixtures.js";

describe("event patrol across observers", () => {
  useDragonfly();
  test("combines spot checks, separates cycles and rejects off-map or revoked observers", async () => {
    await using redis = await openStore(makeConfiguration().redis.keyPrefix);
    const route = createPatrolRoute(redis.store);

    const observer = (id: string) => {
      const { socket } = makeSocket(id);
      socket.data.guilds = [
        membership("organization-1", [
          Capability.LOOTLOG_EVENTS_READ,
          Capability.LOOTLOG_EVENTS_WRITE,
          Capability.LOOTLOG_PRESENCE_LOCATION_READ,
          Capability.LOOTLOG_ONLINE_PLAYERS_READ,
        ]),
      ];

      return socket;
    };

    const alice = observer("Alice");
    const bob = observer("Bob");

    const scope: typeof PatrolRequest.Type = {
      organizationId: "organization-1",
      world: "classic",
      mapId: 7,
      npcLevel: 100,
      npcType: "HERO",
      npcName: "Młody Smok",
      cycle: 1796144400000,
      action: "snapshot",
      points: [],
      target: { heroId: "hero", eventId: "event" },
    };

    const send = (socket: typeof alice, patch: Partial<typeof scope>) =>
      Effect.runPromise(route.run(socket, { ...scope, ...patch }));

    const first = await send(alice, {
      action: "observe",
      points: [11, 12],
      required: [11, 12, 13],
    });

    expect(first.records.some((record) => record.kind === "complete")).toBe(
      false,
    );
    await send(bob, {
      action: "observe",
      points: [12, 13],
      required: [11, 12, 13],
    });
    await send(alice, { action: "manual" });
    await send(bob, { action: "run" });
    const team = await send(alice, {});
    expect(team.records).toHaveLength(7);
    expect(team.records).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "point",
          point: 11,
          name: "Hero-Alice",
        }),
        expect.objectContaining({ kind: "point", point: 13, name: "Hero-Bob" }),
        expect.objectContaining({ kind: "complete", name: "Hero-Bob" }),
        expect.objectContaining({ kind: "runner", name: "Hero-Bob" }),
        expect.objectContaining({ kind: "manual", name: "Hero-Alice" }),
      ]),
    );
    expect((await send(bob, { action: "stop" })).records).toHaveLength(6);
    expect((await send(bob, { cycle: scope.cycle + 1 })).records).toHaveLength(
      0,
    );
    await expect(
      send(bob, { action: "observe", mapId: 8, points: [14] }),
    ).rejects.toThrow();
    await expect(send(alice, { world: "other" })).rejects.toThrow();

    const ice = {
      npcType: "EVENT_HERO",
      npcName: "Hipotermia",
      npcLevel: 100,
      action: "observe",
    } as const;

    const event = await send(bob, ice);
    expect(event.records.map((record) => record.kind).toSorted()).toEqual([
      "map",
      "visit",
    ]);
    Object.assign(bob.data.presence?.character ?? {}, { lvl: 49 });
    await expect(
      send(bob, { ...ice, cycle: scope.cycle + 1 }),
    ).rejects.toThrow();

    const visited = await send(bob, {
      ...ice,
      cycle: scope.cycle + 1,
      action: "visit",
    });

    expect(visited.records.map((record) => record.kind)).toEqual(["visit"]);
    const web = observer("Reader");
    Object.assign(web.data, { platform: "web-app", presence: undefined });
    expect((await send(web, {})).records).toHaveLength(6);
    const watch = { viewer: { id: "map", watch: true } };
    const position = { x: 22, y: 31 };
    await send(bob, { action: "run" });
    expect((await send(bob, { position })).demandUntil).toBeUndefined();
    await send(web, watch);
    expect((await send(web, watch)).positions).toEqual([]);
    const second = observer("Reader2");
    Object.assign(second.data, { platform: "web-app", presence: undefined });
    await send(second, watch);
    await send(web, { viewer: { id: "map", watch: false } });
    expect((await send(bob, { position })).demandUntil).toBeGreaterThan(0);
    expect((await send(second, watch)).positions).toEqual([
      { sessionId: "presence-Bob", ...position },
    ]);
    await Effect.runPromise(releasePatrolLeases(bob.data));
    expect((await send(second, watch)).positions).toEqual([]);
    await send(bob, { position });
    const alternate = observer("Alt");
    Object.assign(alternate.data, { userId: bob.data.userId });
    await send(alternate, { action: "run" });
    expect((await send(second, watch)).positions).toEqual([]);
    expect((await send(bob, { position })).demandUntil).toBeUndefined();
    await send(bob, { action: "stop" });
    expect((await send(alternate, { position })).demandUntil).toBeGreaterThan(
      0,
    );
    await send(bob, { action: "run" });
    expect((await send(alice, {})).positions).toBeUndefined();
    await expect(send(web, { position })).rejects.toThrow();
    await expect(send(alice, watch)).rejects.toThrow();
    await Effect.runPromise(releasePatrolLeases(second.data));
    expect((await send(bob, { position })).demandUntil).toBeUndefined();
    expect((await send(web, watch)).positions).toEqual([]);
    await send(bob, { action: "stop" });
    await send(bob, { position });
    expect((await send(web, watch)).positions).toEqual([]);
    const routeIds = [7, 8];

    const patch = {
      action: "observe",
      points: [11],
      required: [11],
      route: routeIds,
      freshMinutes: 1,
    } as const;

    expect((await send(alice, patch)).circuitAt).toBeUndefined();
    Object.assign(alice.data.presence?.location ?? {}, { mapId: 8 });
    const circuit = await send(alice, { ...patch, mapId: 8 });
    expect(circuit.circuitAt).toBe(circuit.at);
    expect(circuit.visits?.map((v) => v.mapId)).toEqual([7, 8]);
    expect((await send(web, { route: [7, 8, 9] })).circuitAt).toBeUndefined();
    expect((await send(web, { route: [8, 7] })).circuitAt).toBe(circuit.at);
    await expect(send(web, { action: "manual" })).rejects.toThrow();
    web.data.guilds = [
      membership("organization-1", [Capability.LOOTLOG_EVENTS_READ]),
    ];
    await expect(send(web, {})).rejects.toThrow();
    alice.data.guilds = [];
    await expect(send(alice, {})).rejects.toThrow();
  });
});
