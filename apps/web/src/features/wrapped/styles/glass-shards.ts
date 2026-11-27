import type { WrappedRarity } from "../wrapped-slides";
import { createSeededRandom } from "./seeded-random";

type Point = readonly [number, number];

export type GlassShard = {
  points: string;
  fill: string;
  delay: number;
  offsetX: string;
  offsetY: string;
  rotation: string;
};

const COLUMNS = 6;

const ROWS = 9;

const WIDTH = 90;

const HEIGHT = 150;

const CELL_WIDTH = WIDTH / COLUMNS;

const CELL_HEIGHT = HEIGHT / ROWS;

const BASE_HUE: Record<WrappedRarity, number> = { uniq: 42, hero: 212, leg: 8 };

const jitter = (
  random: () => number,
  index: number,
  last: number,
  cell: number,
) => (index > 0 && index < last ? (random() - 0.5) * cell * 0.7 : 0);

const buildLattice = (random: () => number): Point[] =>
  Array.from({ length: (ROWS + 1) * (COLUMNS + 1) }, (_, index) => {
    const column = index % (COLUMNS + 1);
    const row = Math.floor(index / (COLUMNS + 1));
    const x = column * CELL_WIDTH + jitter(random, column, COLUMNS, CELL_WIDTH);
    const y = row * CELL_HEIGHT + jitter(random, row, ROWS, CELL_HEIGHT);

    return [x, y];
  });

const buildShard = (
  triangle: readonly Point[],
  random: () => number,
  baseHue: number,
): GlassShard => {
  const centerX = triangle.reduce((total, [x]) => total + x, 0) / 3;
  const centerY = triangle.reduce((total, [, y]) => total + y, 0) / 3;

  const distance = Math.hypot(
    (centerX - WIDTH / 2) / (WIDTH / 2),
    (centerY - HEIGHT / 2) / (HEIGHT / 2),
  );

  const hues = [baseHue, baseHue + 18, baseHue - 22, baseHue, 282, 172];
  const hue = hues[Math.floor(random() * hues.length)] ?? baseHue;
  const saturation = Math.floor(70 + random() * 22);
  const lightness = Math.floor(30 + random() * 30);

  return {
    points: triangle
      .map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`)
      .join(" "),
    fill: `hsl(${hue} ${saturation}% ${lightness}%)`,
    delay: Math.floor(distance * 520),
    offsetX: `${((centerX - WIDTH / 2) * 1.6).toFixed(0)}px`,
    offsetY: `${((centerY - HEIGHT / 2) * 1.6).toFixed(0)}px`,
    rotation: `${Math.trunc(random() * 240 - 120)}deg`,
  };
};

export const buildGlassShards = (
  seed: number,
  rarity: WrappedRarity,
): GlassShard[] => {
  const random = createSeededRandom(seed * 9973 + 7);
  const lattice = buildLattice(random);
  const corner = (index: number): Point => lattice[index] ?? [0, 0];

  return Array.from({ length: ROWS * COLUMNS }, (_, cell) => {
    const origin =
      Math.floor(cell / COLUMNS) * (COLUMNS + 1) + (cell % COLUMNS);

    const quad = [
      corner(origin),
      corner(origin + 1),
      corner(origin + COLUMNS + 2),
      corner(origin + COLUMNS + 1),
    ] as const;

    const triangles =
      random() < 0.5
        ? [
            [quad[0], quad[1], quad[2]],
            [quad[0], quad[2], quad[3]],
          ]
        : [
            [quad[0], quad[1], quad[3]],
            [quad[1], quad[2], quad[3]],
          ];

    return triangles.map((triangle) =>
      buildShard(triangle, random, BASE_HUE[rarity]),
    );
  }).flat();
};
