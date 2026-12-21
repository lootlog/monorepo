import { expect, it } from "vitest";
import { sampleGrowthLine } from "./sample-growth-line";

it("keeps the first and last battle and both extremes in each pixel in battle order", () => {
  const values = [5, 9, 6, 1, 4, 3, 0, 7, 8, 2];
  const points = values.map((y, index) => ({ x: index / 5, y }));

  expect(sampleGrowthLine(points).map(({ y }) => y)).toEqual([
    5, 9, 1, 0, 8, 2,
  ]);
});

it("keeps sparse battles and never draws through a missing value", () => {
  const sparse = [
    { x: 0, y: 1 },
    { x: 1, y: 1 },
    { x: 2, y: 1 },
  ];

  const gap = [
    { x: 0, y: 1 },
    { x: 0.1, y: null },
    { x: 0.2, y: 1 },
  ];

  expect(sampleGrowthLine(sparse)).toEqual(sparse);
  expect(sampleGrowthLine(gap)).toEqual(gap);
});
