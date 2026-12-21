import { it, expect } from "vitest";
import { atlasLayout } from "./atlas-layout";

it("keeps the northern exit above its counterpart, coalesces adjacent gates and separates disconnected floors", () => {
  const floor = { width: 64, height: 64, name: "Pass", gateways: [] };

  const regions = [
    {
      ...floor,
      mapId: 3325,
      gateways: [
        { id: 3327, x: 9, y: 0 },
        { id: 3327, x: 10, y: 0 },
        { id: 89, x: 11, y: 0 },
      ],
    },
    { ...floor, mapId: 3327, gateways: [{ id: 3325, x: 41, y: 63 }] },
    { ...floor, mapId: 89, gateways: [{ id: 4, x: 31, y: 34 }] },
    { ...floor, mapId: 4 },
    { ...floor, mapId: 56 },
  ];

  const { positions, paths } = atlasLayout(regions);
  expect(positions.get(3327)?.y).toBeLessThan(positions.get(3325)?.y ?? 0);
  expect(paths.get(3325)?.size).toBe(2);
  expect(paths.get(89)?.get(4)?.interior).toBe(true);
  expect(
    new Set(Array.from(positions.values(), (p) => p.x + "," + p.y)).size,
  ).toBe(5);
  expect(atlasLayout([...regions].reverse()).positions).toEqual(positions);
});
