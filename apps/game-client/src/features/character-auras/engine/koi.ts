import type { Brush, TipFrame } from "./decor";
import { smoothstep, TAU, type Rgb } from "./math";
import { pixelEllipse, pixelGlint, plot } from "./paint";
import type { AuraPlacement } from "./placement";

const PEARL: Rgb = [255, 249, 218];

const CORAL: Rgb = [255, 85, 32];

const JADE: Rgb = [51, 246, 202];

const TURN = 3;

function drawKoiFish(
  b: Brush,
  x: number,
  y: number,
  heading: number,
  jade: boolean,
) {
  const ctx = b.dim("transformed");
  const patch = jade ? "#0e918f" : "#f43b15";
  const fin = jade ? "#50ffde" : "#ffad38";
  const phase = b.time * TAU * 1.5 + (jade ? Math.PI : 0);
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.rotate(heading);
  ctx.globalAlpha = b.intensity;
  ctx.fillStyle = fin;
  ctx.fillRect(-2, -4, 3, 8);
  ctx.save();
  ctx.translate(-3, 0);
  ctx.rotate(Math.sin(phase) * 0.45);
  ctx.fillRect(-4, -1, 5, 2);
  ctx.translate(-3, 0);
  ctx.rotate(Math.sin(phase - 1) * 0.65);
  ctx.fillRect(-3, -2, 4, 4);
  ctx.fillRect(-5, -3, 3, 2);
  ctx.fillRect(-5, 1, 3, 2);
  ctx.fillStyle = "#fff8d8";
  ctx.fillRect(-4, -2, 2, 1);
  ctx.fillRect(-4, 1, 2, 1);
  ctx.restore();
  ctx.fillStyle = "#342347";
  ctx.fillRect(-4, -2, 10, 4);
  ctx.fillRect(-2, -3, 7, 6);
  ctx.fillStyle = "#fff8d8";
  ctx.fillRect(-4, -1, 10, 2);
  ctx.fillRect(-2, -2, 7, 4);
  ctx.fillStyle = patch;
  ctx.fillRect(-3, -1, 3, 2);
  ctx.fillRect(1, -2, 3, 3);
  ctx.fillStyle = "#251933";
  ctx.fillRect(4, -2, 1, 1);
  ctx.fillRect(4, 1, 1, 1);
  ctx.restore();
}

export function splash(
  b: Brush,
  x: number,
  y: number,
  age: number,
  color: Rgb,
) {
  if (age < 0 || age >= 1) return;
  const ctx = b.lit();
  const alpha = b.intensity * (1 - age);
  const radius = 3 + age * 12;
  pixelEllipse(ctx, x, y, radius, radius * 0.34, JADE, alpha, 0, 1);

  if (age > 0.2)
    pixelEllipse(
      ctx,
      x,
      y,
      radius - 4,
      (radius - 4) * 0.34,
      color,
      alpha * 0.7,
      0,
      1,
    );

  for (let i = -2; i <= 2; i++) {
    const t = age / (0.72 - Math.abs(i) * 0.1);

    if (t >= 1) continue;
    const height = (16 - Math.abs(i) * 4) * 4 * t * (1 - t);
    plot(ctx, x + i * t * 7, y - height, PEARL, alpha);
    plot(ctx, x + i * t * 7, y - height + 1, JADE, alpha);
  }
}

function orbitY(angle: number, side: number, peak: number) {
  const height = Math.sin(angle);

  if (angle < Math.PI) return -peak * height;

  if (side < 0) return -7 * height;
  const distance = Math.min(angle - Math.PI, 2 * TAU - angle);

  return 7 * height * (2 * smoothstep(0, 1.3, distance) - 1);
}

export function drawKoi(b: Brush, place: AuraPlacement, front: boolean) {
  const { bounds } = place.silhouette;
  const cx = place.x + bounds.x + bounds.w / 2;
  const cy = place.feetY - 2;
  const radius = bounds.w / 2 + 11;
  const peak = cy - (place.y + bounds.y) + 10;

  for (let i = 0; i < 2; i++) {
    const side = i === 0 ? 1 : -1;
    const time = (b.time + i * TURN) % (2 * TURN);
    const angle = (time * TAU) / TURN;
    const leap = time < TURN / 2;
    const color = i === 0 ? CORAL : JADE;

    if (front) {
      splash(b, cx + side * radius, cy, time, color);
      splash(b, cx - side * radius, cy, time - TURN / 2, color);
    }

    const depth = orbitY(angle, side, peak);
    const inFront = depth > 0;

    if (front !== inFront) continue;

    const x = cx + side * radius * Math.cos(angle);
    const y = cy + depth;
    const next = angle + 0.05;

    const heading = Math.atan2(
      orbitY(next, side, peak) - depth,
      side * radius * (Math.cos(next) - Math.cos(angle)),
    );

    const ctx = b.lit();

    for (let k = 1; k <= 10; k++) {
      const trail = angle - k * 0.08;

      if (trail < 0 || (!leap && trail < Math.PI)) break;
      const tx = cx + side * radius * Math.cos(trail);

      const ty = cy + orbitY(trail, side, peak);
      const alpha = b.intensity * (1 - k / 11);
      plot(ctx, tx, ty, color, alpha);

      if (k % 2 === 0)
        plot(ctx, tx + side * 2, ty + (leap ? 2 : 3), PEARL, alpha * 0.65);
    }

    drawKoiFish(b, x, y, heading, i === 1);

    if (leap) {
      const shine = 1 - Math.abs(time - TURN / 4) * 4;

      if (shine > 0)
        pixelGlint(b.lit(), x, y - 6, 3, PEARL, color, shine * b.intensity);
    }
  }
}

export function drawWaves({ b, L, R, B, light, mid, dark, a }: TipFrame): void {
  for (let x = L - 2; x <= R + 2; x++) {
    const phase = x * 0.3 - b.time * 4;
    const y = Math.round(B + 3 + Math.sin(phase) * 1.6);
    plot(b.lit(), x, y, Math.sin(phase) < -0.7 ? [255, 255, 255] : light, a);
    plot(b.lit(), x, y + 1, mid, a * 0.8);
    plot(b.lit(), x, y + 2, dark, a * 0.5);
  }
}

export function drawTipKoi(frame: TipFrame): void {
  drawWaves(frame);
  const { b, L, W, B } = frame;
  const phase = (b.time * TAU) / 6;
  const dx = Math.cos(phase) * (W / 2 - 7);
  const dy = Math.sin(phase) * 4;

  const heading = Math.atan2(
    4 * Math.cos(phase),
    -(W / 2 - 7) * Math.sin(phase),
  );

  drawKoiFish(b, L + W / 2 + dx, B + 10 + dy, heading, false);
  drawKoiFish(b, L + W / 2 - dx, B + 10 - dy, heading + Math.PI, true);
}
