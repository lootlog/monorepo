import { clamp } from "es-toolkit";
import { TAU, noise1, rgba, type Rgb } from "./math";
import {
  coverRect,
  pixelArc,
  pixelDisc,
  pixelEllipse,
  pixelGlint,
  pixelLine,
  plot,
  softEllipse,
} from "./paint";
import type { Brush } from "./decor";
import { groundRadius, type AuraPlacement } from "./placement";

const ORBITS = [
  { at: 0.3, speed: 1.7, tilt: -0.22, color: 0 },
  { at: 0.58, speed: -1.25, tilt: 0.16, color: 3 },
  { at: 0.86, speed: 2.1, tilt: -0.08, color: 2 },
];

export function drawRays(b: Brush, place: AuraPlacement): void {
  const intensity = b.intensity;
  const { bounds } = place.silhouette;
  const cx = place.x + bounds.x + bounds.w / 2;
  const cy = place.y + bounds.y + bounds.h * 0.38;
  const reach = Math.max(bounds.w, bounds.h) * 0.5;
  const [light, mid] = b.tones;
  const count = 16;
  const turn = b.time * 0.25;

  for (let i = 0; i < count; i++) {
    const angle = turn + (i / count) * TAU;
    const long = i % 2 === 0;
    const flicker = 0.75 + 0.25 * noise1(b.time * 0.9 + i * 3.3, 21);
    const from = reach * 0.6;
    const to = reach + (long ? 16 : 8) * flicker;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const a = (long ? 0.7 : 0.45) * intensity * flicker;
    pixelLine(
      b.lit(),
      cx + cos * from,
      cy + sin * from,
      cx + cos * to,
      cy + sin * to,
      long ? light : mid,
      a,
      0.05,
    );
  }
}

export function drawMoon(b: Brush, place: AuraPlacement, beat: number): void {
  const intensity = b.intensity;
  const { head, bounds } = place.silhouette;

  const r = Math.round(
    clamp(bounds.w * 0.38, 7, 12) * (place.ground ? 1 : 0.9),
  );

  const lag = place.ground ? b.lag : { x: 0, y: 0 };

  const x = Math.round(
    place.x + head.x + (place.ground ? r * 0.75 : 0) + lag.x * 1.3,
  );

  const y = Math.round(
    place.y + head.y + (place.ground ? r * 0.15 : 0) + lag.y,
  );

  softEllipse(
    b.lit(),
    x,
    y,
    r * 2.2,
    r * 2.2,
    [200, 20, 30],
    0.35 * intensity * beat,
  );
  const dim = b.dim();
  dim.fillStyle = rgba([110, 8, 16], 0.97 * intensity);
  pixelDisc(dim, x, y, r);
  dim.fillStyle = rgba([150, 18, 26], 0.97 * intensity);
  pixelDisc(dim, x - 1, y - 1, r - 2);
  dim.fillStyle = rgba([70, 0, 8], 0.9 * intensity);

  for (const [cx, cy, cr] of [
    [-0.35, -0.15, 0.24],
    [0.3, 0.35, 0.18],
    [0.35, -0.4, 0.12],
  ] as const) {
    pixelDisc(
      dim,
      x + Math.round(cx * r),
      y + Math.round(cy * r),
      Math.max(1, Math.round(cr * r)),
    );
  }

  pixelEllipse(
    b.lit(),
    x,
    y,
    r,
    r,
    [255, 70, 60],
    0.9 * intensity * clamp(beat, 0.6, 1.2),
    0,
    1,
  );
}

export function drawTongues(
  b: Brush,
  place: AuraPlacement,
  eruption: number,
): void {
  const intensity = b.intensity;
  const edge = place.silhouette.edge;

  if (!edge.length) return;
  const count = place.ground ? 14 : 22;
  const base = (place.ground ? 6 : 5) * (1 + eruption);
  const ctx = b.lit();

  for (let i = 0; i < count; i++) {
    const site = edge[Math.floor(((i + 0.5) / count) * edge.length)];

    if (!site || site.ny > 0.5) continue;
    const t = b.time * 2.6 + i * 1.7;

    const height =
      base + noise1(t, i) * 2.5 + (0.5 + 0.5 * noise1(t * 2.1, i + 90)) * 4;

    const width = 1.6 + 0.6 * (0.5 + 0.5 * noise1(t * 0.8, i + 40));
    const x = place.x + site.x + site.nx * 1.5;
    const y = place.y + site.y + site.ny * 1.5 + 1;
    const tipX = x + noise1(t * 1.4, i + 70) * 2.6 + site.nx * 2;
    const tipY = y - height;
    const left = Math.min(x - width, tipX);
    coverRect(
      ctx,
      left,
      tipY,
      Math.max(x + width, tipX) - left,
      height + width,
    );
    const gradient = ctx.createLinearGradient(x, y, tipX, tipY);
    gradient.addColorStop(0, "rgba(255,244,190,0.95)");
    gradient.addColorStop(0.3, "rgba(255,170,50,0.85)");
    gradient.addColorStop(0.7, "rgba(230,50,12,0.5)");
    gradient.addColorStop(1, "rgba(120,10,0,0)");
    ctx.globalAlpha = 0.85 * Math.min(1, intensity);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(x - width, y);
    ctx.quadraticCurveTo(x - width, y - height * 0.55, tipX, tipY);
    ctx.quadraticCurveTo(x + width, y - height * 0.55, x + width, y);
    ctx.quadraticCurveTo(x, y + width, x - width, y);
    ctx.fill();
  }

  ctx.globalAlpha = 1;
}

function layoutOrbits(place: AuraPlacement) {
  const { bounds } = place.silhouette;
  const cx = place.x + bounds.x + bounds.w / 2;
  const rx = place.ground ? clamp(bounds.w * 0.75, 15, 26) : bounds.w / 2 + 12;
  const ry = place.ground ? rx * 0.3 : bounds.h * 0.18;

  return ORBITS.flatMap((orbit, index) => {
    if (!place.ground && index === 1) return [];

    const cy =
      place.y +
      bounds.y +
      bounds.h * (place.ground ? orbit.at : index ? 0.75 : 0.25);

    return [
      {
        orbit,
        phase: index * 2.1,
        at: (angle: number): [number, number] => {
          const ox = Math.cos(angle) * rx;

          return [cx + ox, cy + Math.sin(angle) * ry + ox * orbit.tilt];
        },
      },
    ];
  });
}

export const orbitHeads = (place: AuraPlacement, time: number) =>
  layoutOrbits(place).map(({ orbit, phase, at }) =>
    at(time * orbit.speed + phase),
  );

export function drawOrbits(
  b: Brush,
  place: AuraPlacement,
  front: boolean,
  rim: Rgb,
): void {
  const intensity = b.intensity;

  for (const { orbit, phase, at } of layoutOrbits(place)) {
    const color = b.palette[orbit.color] ?? rim;
    const head = b.time * orbit.speed + phase;
    const tail = 9;

    for (let k = tail; k >= 0; k--) {
      const angle = head - Math.sign(orbit.speed) * k * 0.11;

      if (Math.sin(angle) > 0 !== front) continue;
      const [x, y] = at(angle);

      if (k === 0)
        pixelGlint(b.lit(), x, y, 2, [255, 255, 255], color, intensity);
      else plot(b.lit(), x, y, color, (1 - k / tail) * 0.9 * intensity);
    }
  }
}

export function drawHalo(
  b: Brush,
  place: AuraPlacement,
  front: boolean,
  raised: boolean,
): void {
  const { head, bounds } = place.silhouette;
  const [light, mid] = b.tones;
  const rx = Math.round(clamp(bounds.w * 0.3, 5, 9));
  const ry = Math.max(2, Math.round(rx * 0.32));
  const x = Math.round(place.x + head.x);
  const y = Math.round(place.y + head.y) - 4 - (raised ? 1 : 0);
  const a = b.intensity;
  pixelArc(b.lit(), x, y, rx, ry, light, 0.9 * a, front);
  pixelArc(b.lit(), x, y - 1, rx, ry, mid, 0.45 * a, front);
}

const DRAGON_SEGMENTS = 11;

const DRAGON_GAP = 0.15;

const DRAGON_TURN = 30;

export function drawFireDragon(
  b: Brush,
  place: AuraPlacement,
  front: boolean,
  step: number,
): void {
  const { bounds } = place.silhouette;
  const [light, mid, dark] = b.tones;
  const cx = place.x + bounds.x + bounds.w / 2;
  const cy = place.y + bounds.y + bounds.h * 0.55;
  const rx = Math.round(bounds.w * 0.5 + 12);
  const ry = Math.max(4, Math.round(rx * 0.35));
  const head = (step / DRAGON_TURN) * TAU;
  const lit = b.lit();
  const a = b.intensity;

  for (let k = DRAGON_SEGMENTS - 1; k >= 0; k--) {
    const angle = head - k * DRAGON_GAP;

    if (Math.sin(angle) >= 0 !== front) continue;
    const x = Math.round(cx + Math.cos(angle) * rx);

    const y = Math.round(
      cy + Math.sin(angle) * ry + Math.sin(step * 0.8 - k * 0.9) * 1.5,
    );

    if (k === 0) drawDragonHead(lit, x, y, -Math.sin(angle), b.tones, a);
    else if (k < 7) {
      plot(lit, x, y, mid, a);
      plot(lit, x + 1, y, mid, a);
      plot(lit, x, y + 1, k < 4 ? light : mid, a * 0.9);
      plot(lit, x + 1, y + 1, k < 4 ? light : mid, a * 0.9);
      plot(lit, x, y - 1, dark, a * 0.8);
    } else plot(lit, x, y, k < 9 ? mid : dark, a);

    if (k === 3) drawDragonWings(lit, x, y, step, mid, dark, a);
  }
}

function drawDragonHead(
  lit: CanvasRenderingContext2D,
  x: number,
  y: number,
  dir: number,
  tones: readonly [Rgb, Rgb, Rgb],
  a: number,
): void {
  const [light, mid, dark] = tones;
  const f = dir < 0 ? -1 : 1;

  for (let dx = 0; dx < 3; dx++) {
    plot(lit, x + f * dx, y, mid, a);
    plot(lit, x + f * dx, y + 1, dx === 2 ? mid : light, a);
  }

  plot(lit, x + f * 3, y + 1, mid, a);
  plot(lit, x - f, y - 2, dark, a);
  plot(lit, x, y - 1, dark, a);
  plot(lit, x + f, y, [255, 255, 200], a);
  plot(lit, x + f * 5, y + 1, light, a * 0.6);
}

function drawDragonWings(
  lit: CanvasRenderingContext2D,
  x: number,
  y: number,
  step: number,
  mid: Rgb,
  dark: Rgb,
  a: number,
): void {
  const up = step % 2 === 0;
  const tip = up ? -5 : -2;

  for (const side of [-1, 1]) {
    pixelLine(lit, x, y - 1, x + side * 4, y + tip, dark, a, a);
    pixelLine(
      lit,
      x + side * 4,
      y + tip,
      x + side * 2,
      y - 1,
      mid,
      a * 0.8,
      a * 0.8,
    );
  }
}

const CROWN_GEMS: readonly Rgb[] = [
  [255, 70, 90],
  [90, 170, 255],
  [255, 70, 90],
];

export function drawCrown(
  b: Brush,
  place: AuraPlacement,
  raised: boolean,
  step: number,
): void {
  const { head } = place.silhouette;
  const [light, mid, dark] = b.tones;
  const a = b.intensity;
  const lit = b.lit();
  const x = Math.round(place.x + head.x) - 4;
  const y = Math.round(place.y + head.y) - 6 - (raised ? 1 : 0);

  for (let i = 0; i < 9; i++) {
    plot(lit, x + i, y + 2, i % 4 === 0 ? light : mid, a);
    plot(lit, x + i, y + 3, dark, a * 0.8);
  }

  for (const [n, px] of [0, 4, 8].entries()) {
    plot(lit, x + px, y, mid, a);
    plot(lit, x + px, y + 1, light, a);
    plot(lit, x + px, y + 2, CROWN_GEMS[n] ?? light, a);
  }

  plot(lit, x + 2, y + 1, mid, a * 0.8);
  plot(lit, x + 6, y + 1, mid, a * 0.8);
  const glint = step % 12;

  if (glint < 3)
    pixelGlint(lit, x + glint * 4, y, 1, [255, 255, 255], light, a * 0.9);
}

export function drawShards(
  b: Brush,
  place: AuraPlacement,
  front: boolean,
  freeze: number,
): void {
  const intensity = b.intensity;
  const rx = groundRadius(place);
  const ry = rx * 0.36;
  const count = 11;
  const ctx = b.lit();

  for (let i = 0; i < count; i++) {
    const angle = (i / count) * TAU + 0.3;
    const depth = Math.sin(angle);

    if (depth > 0 !== front) continue;
    const x = Math.round(place.feetX + Math.cos(angle) * rx * 0.95);
    const y = Math.round(place.feetY - 2 + depth * ry * 0.95);

    const height = Math.round((4 + ((i * 7919) % 5)) * (1 + freeze * 0.9));

    const lean = Math.round(Math.cos(angle) * 2);
    coverRect(ctx, x - 2, y - height, 4, height + 1);
    ctx.fillStyle = rgba([60, 150, 230], 0.9 * intensity);
    ctx.beginPath();
    ctx.moveTo(x - 2, y + 1);
    ctx.lineTo(x + lean, y - height);
    ctx.lineTo(x + 2, y + 1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = rgba([235, 250, 255], 0.95 * intensity);
    ctx.beginPath();
    ctx.moveTo(x - 1, y);
    ctx.lineTo(x + lean, y - height + 1);
    ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fill();

    if ((b.tick + i * 3) % 14 === 0)
      pixelGlint(
        ctx,
        x + lean,
        y - height,
        2,
        [255, 255, 255],
        [180, 240, 255],
        intensity,
      );
  }
}
