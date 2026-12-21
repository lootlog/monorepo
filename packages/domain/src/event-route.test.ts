import { expect, it } from "bun:test";
import { moveEventRouteItem, sortByEventRoute } from "./event-route.js";

it("reconciles an edited route with removed and newly discovered checkpoints without changing the catalog", () => {
  const points = [{ id: 7 }, { id: 10 }, { id: 14 }, { id: 19 }];
  const route = moveEventRouteItem([10, 14, 20], 14, -1);
  const result = sortByEventRoute(points, route, (point) => point.id);
  expect(result.map((point) => point.id)).toEqual([14, 10, 7, 19]);
  expect(points.map((point) => point.id)).toEqual([7, 10, 14, 19]);
});
