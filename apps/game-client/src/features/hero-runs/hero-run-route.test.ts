import { expect, it } from "vitest";
import { planHeroRunRoute } from "./hero-run-route";

const target = (mapId: number) => ({
  mapId,
  name: "Mapa " + mapId,
  visitedAt: null,
  visitedById: null,
});

const atlas = (edges: number[][]) =>
  new Map(
    edges.map((ids, id) => [
      id,
      {
        name: target(id).name,
        gateways: ids.map((id) => ({ id })),
      },
    ]),
  );

it("finishes on the long branch instead of backtracking from the lowest map ID", () => {
  const route = planHeroRunRoute([target(1), target(2), target(3)], {
    currentMapId: 0,
    atlas: atlas([[1, 2], [0, 3], [0], [1]]),
  });

  expect(route.maps.map((map) => map.mapId)).toEqual([2, 1, 3]);
  expect(route.next?.mapId).toBe(2);
});

it("uses checked maps for transit but never proposes checking them again", () => {
  const visited = { ...target(2), visitedAt: "2026-12-28T00:00:00Z" };

  const route = planHeroRunRoute([target(1), visited, target(3)], {
    currentMapId: 0,
    atlas: atlas([[2], [0], [3], []]),
  });

  expect(route.next?.mapId).toBe(3);
  expect(route.via).toBe("Mapa 2");
  expect(route.maps.map((map) => map.mapId)).toEqual([3, 1, 2]);
});

it("prioritizes the detection and uses live exits on the current map", () => {
  const route = planHeroRunRoute([target(0), target(1), target(3)], {
    currentMapId: 0,
    sightedMap: "Mapa 3",
    gateways: [{ id: 2 }],
    atlas: atlas([[3], [0], [3], [0]]),
  });

  expect(route.next?.mapId).toBe(3);
  expect(route.via).toBe("Mapa 2");
});

it("does not invent a reverse gateway or recommend an unreachable target", () => {
  const route = planHeroRunRoute([target(1)], {
    currentMapId: 0,
    atlas: atlas([[], [0]]),
  });

  expect(route.next).toBeUndefined();
  expect(route.maps).toEqual([target(1)]);
});

it("keeps local directions when the atlas is unavailable", () => {
  const maps = [target(1), target(2)];
  expect(planHeroRunRoute(maps, { currentMapId: 2 }).next?.mapId).toBe(2);
  expect(
    planHeroRunRoute(maps, { currentMapId: 0, gateways: [{ id: 2 }] }).next
      ?.mapId,
  ).toBe(2);
});

it("keeps one-way exits in the right direction when ordering a long route", () => {
  const maps = Array.from({ length: 11 }, (_, i) => target(i + 1));

  const chain = Array.from({ length: 12 }, (_, i) =>
    i === 1 ? [] : [i === 0 ? 11 : i - 1],
  );

  const route = planHeroRunRoute(maps, {
    currentMapId: 0,
    atlas: atlas(chain),
  });

  expect(route.maps).toEqual(maps.toReversed());
});

it("takes the farther short branch first to avoid retracing a long corridor", () => {
  const edges = Array.from({ length: 13 }, (_, id) => [id - 1, id + 1]);
  edges[0] = [1, 12];
  edges[10] = [9];
  edges[11] = [12];
  edges[12] = [0, 11];
  const maps = Array.from({ length: 11 }, (_, i) => target(i + 1));

  const route = planHeroRunRoute(maps, {
    currentMapId: 0,
    atlas: atlas(edges),
  });

  expect(route.next?.mapId).toBe(11);
  expect(route.via).toBe("Mapa 12");
  expect(route.maps.slice(1)).toEqual(maps.slice(0, 10));
});
