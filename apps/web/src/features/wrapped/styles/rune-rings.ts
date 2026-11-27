import { createSeededRandom } from "./seeded-random";

const point = (radius: number, degrees: number) => {
  const angle = (degrees * Math.PI) / 180;

  return {
    x: (radius * Math.cos(angle)).toFixed(1),
    y: (radius * Math.sin(angle)).toFixed(1),
  };
};

const triangle = (rotation: number) =>
  [0, 1, 2]
    .map((corner) => {
      const { x, y } = point(74, rotation + corner * 120 - 90);

      return `${x},${y}`;
    })
    .join(" ");

export const buildRuneRings = (seed: number) => {
  const random = createSeededRandom(seed * 7919 + 13);

  return {
    runes: Array.from({ length: 20 }, (_, index) => ({
      path: `M0 0${Array.from(
        { length: 4 },
        () => `L${(random() * 6 - 3).toFixed(1)} ${(-random() * 8).toFixed(1)}`,
      ).join("")}`,
      transform: `rotate(${index * 18}) translate(0 -79)`,
    })),
    triangles: [triangle(0), triangle(180)],
    dots: Array.from({ length: 6 }, (_, index) => point(74, index * 60 - 90)),
    ticks: Array.from({ length: 12 }, (_, index) => {
      const inner = point(46, index * 30);
      const outer = point(52, index * 30);

      return `M${inner.x} ${inner.y}L${outer.x} ${outer.y}`;
    }),
  };
};
