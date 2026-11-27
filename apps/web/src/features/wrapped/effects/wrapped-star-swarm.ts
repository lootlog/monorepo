import { shuffle } from "es-toolkit";
import { randomBetween } from "./wrapped-particles";

export type CanvasMetrics = { width: number; height: number; unit: number };

export type CanvasPointer = { x: number; y: number; ratio: number } | null;

type Star = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetX: number | null;
  targetY: number;
  twinkle: number;
  tint: number;
};

const STAR_COUNT = 1700;

const FREE_STARS = 200;

const HOLD_MS = 1700;

const STAR_FONT = '"Unbounded Variable", sans-serif';

const TINTS = ["#ffffff", "#bfe9ff", "#ffd1f3", "#c9ffe9", "#fff3b8"];

const rasterizeTargets = (
  element: HTMLElement,
  stage: HTMLElement,
  metrics: CanvasMetrics,
) => {
  const box = element.getBoundingClientRect();
  const stageBox = stage.getBoundingClientRect();
  const scale = metrics.width / stageBox.width;
  const width = Math.round(box.width * scale);
  const height = Math.round(box.height * scale);
  const lines = (element.dataset.stars ?? "").split("|");
  const sketch = document.createElement("canvas");
  const context = sketch.getContext("2d", { willReadFrequently: true });

  if (!context || width === 0 || height === 0) return [];

  sketch.width = width;
  sketch.height = height;

  let fontSize = height / lines.length;

  context.font = `900 ${fontSize}px ${STAR_FONT}`;

  const widest = Math.max(
    ...lines.map((line) => context.measureText(line).width),
  );

  if (widest > width) fontSize *= width / widest;

  context.font = `900 ${fontSize}px ${STAR_FONT}`;
  context.textBaseline = "middle";
  context.fillStyle = "#fff";

  for (const [index, line] of lines.entries()) {
    context.fillText(line, 0, (height / lines.length) * (index + 0.5));
  }

  const pixels = context.getImageData(0, 0, width, height).data;
  const step = Math.max(2, Math.round(metrics.unit * 0.8));
  const offsetX = (box.left - stageBox.left) * scale;
  const offsetY = (box.top - stageBox.top) * scale;
  const targets: Array<readonly [number, number]> = [];

  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      if ((pixels[(y * width + x) * 4 + 3] ?? 0) > 128) {
        targets.push([x + offsetX, y + offsetY]);
      }
    }
  }

  return shuffle(targets);
};

const steerStar = (star: Star, metrics: CanvasMetrics) => {
  if (star.targetX !== null) {
    star.vx = (star.vx + (star.targetX - star.x) * 0.05) * 0.84;
    star.vy = (star.vy + (star.targetY - star.y) * 0.05) * 0.84;

    return;
  }

  star.vx = star.vx * 0.96 + randomBetween(-0.02, 0.02) * metrics.unit;
  star.vy = star.vy * 0.96 + randomBetween(-0.02, 0.02) * metrics.unit;
  star.x = (star.x + metrics.width) % metrics.width;
  star.y = (star.y + metrics.height) % metrics.height;
};

const repelStar = (star: Star, pointer: CanvasPointer, unit: number) => {
  if (!pointer) return;

  const reach = (15 * unit) ** 2;
  const dx = star.x - pointer.x;
  const dy = star.y - pointer.y;
  const distance = dx * dx + dy * dy;

  if (distance >= reach) return;

  const force = ((1 - distance / reach) * 1.8 * unit) / Math.sqrt(distance + 1);

  star.vx += dx * force;
  star.vy += dy * force;
};

export const createStarSwarm = () => {
  let stars: Star[] = [];
  let generation = 0;
  let release: ReturnType<typeof setTimeout> | undefined;

  const populate = (metrics: CanvasMetrics) => {
    if (stars.length > 0) return;

    stars = Array.from({ length: STAR_COUNT }, (_, index) => ({
      x: randomBetween(0, metrics.width),
      y: randomBetween(0, metrics.height),
      vx: 0,
      vy: 0,
      targetX: null,
      targetY: 0,
      twinkle: randomBetween(0, 6),
      tint: index % TINTS.length,
    }));
  };

  const assign = (
    targets: ReadonlyArray<readonly [number, number]>,
    unit: number,
  ) => {
    const assigned = Math.min(targets.length, stars.length - FREE_STARS);

    for (const [index, star] of stars.entries()) {
      const target = index < assigned ? targets[index] : undefined;
      const angle = randomBetween(0, 6.28);
      const speed = randomBetween(1, 6) * unit;

      star.targetX = target?.[0] ?? null;
      star.targetY = target?.[1] ?? 0;
      star.vx += Math.cos(angle) * speed;
      star.vy += Math.sin(angle) * speed;
    }
  };

  const disperse = () => {
    for (const [index, star] of stars.entries()) {
      if (index % 5) star.targetX = null;
    }
  };

  return {
    gather: async (
      element: HTMLElement | null,
      stage: HTMLElement,
      readMetrics: () => CanvasMetrics,
    ) => {
      generation += 1;

      const current = generation;

      clearTimeout(release);
      populate(readMetrics());
      await document.fonts.load(`900 40px ${STAR_FONT}`).catch(() => []);

      if (current !== generation) return;

      const metrics = readMetrics();

      assign(
        element?.isConnected ? rasterizeTargets(element, stage, metrics) : [],
        metrics.unit,
      );

      release = setTimeout(disperse, HOLD_MS);
    },
    paint: (
      context: CanvasRenderingContext2D,
      time: number,
      metrics: CanvasMetrics,
      pointer: CanvasPointer,
    ) => {
      context.globalCompositeOperation = "lighter";

      for (const star of stars) {
        steerStar(star, metrics);
        repelStar(star, pointer, metrics.unit);
        star.x += star.vx;
        star.y += star.vy;

        const gathered = star.targetX !== null;

        const size = gathered
          ? metrics.unit * 0.6
          : metrics.unit * 0.28 * (1.2 + Math.sin(time / 400 + star.twinkle));

        context.globalAlpha = gathered ? 0.95 : 0.55;
        context.fillStyle = TINTS[star.tint] ?? "#ffffff";
        context.fillRect(star.x - size / 2, star.y - size / 2, size, size);
      }
    },
    stop: () => {
      generation += 1;
      clearTimeout(release);
    },
  };
};
