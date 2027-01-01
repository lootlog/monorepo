import type { Brush, TipFrame } from "../decor";
import { smoothstep, TAU, type Rgb } from "../math";
import {
  drawDot,
  drawRunes,
  pixelArc,
  pixelGlint,
  pixelLine,
  plot,
  spritePose,
} from "../paint";
import { restingPose, type TrailingSprings } from "../physics";
import type { AuraPlacement } from "../placement";
import type { AuraKit } from "./kit";

const SILVER: Rgb = [222, 251, 255];

const VIOLET: Rgb = [142, 58, 255];

const GOLD: Rgb = [255, 207, 99];

const STRIKE = 0.6;

const STAGGER = 0.08;

const SIDES = [-1, 1] as const;

const sword = spritePose(
  [
    "    xgx    ",
    "    xsx    ",
    " x  xvx  x ",
    " xg xvx gx ",
    "  xgswsgx  ",
    "   xgcgx   ",
    "  xgwcsgx  ",
    "   xwcvx   ",
    "   xwcvx   ",
    "   xwcvx   ",
    "   xwcsx   ",
    "   xwcsx   ",
    "   xwcsx   ",
    "   xwcsx   ",
    "    xwx    ",
    "    xwx    ",
    "     x     ",
  ],
  {
    x: [28, 12, 72],
    v: [131, 56, 233],
    s: [119, 131, 255],
    c: [125, 232, 255],
    w: SILVER,
    g: GOLD,
  },
);

function blade(b: Brush, x: number, y: number, angle: number, gleam: number) {
  const ctx = b.dim("transformed");
  const dx = Math.sin(angle);
  const dy = Math.cos(angle);
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.rotate(-angle);
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = b.intensity;
  sword(ctx, 0, 8);
  ctx.restore();
  const lit = b.lit();
  drawDot(lit, x, y, 16, VIOLET, b.intensity * 0.45);
  pixelLine(
    lit,
    x - dx * 2,
    y - dy * 2,
    x + dx * 6,
    y + dy * 6,
    SILVER,
    gleam * b.intensity,
    0.48 * b.intensity,
  );
  pixelGlint(lit, x - dx * 4, y - dy * 4, 2, SILVER, GOLD, gleam * b.intensity);
}

function seal(b: Brush, x: number, y: number, size: number) {
  const lit = b.lit();
  const alpha = b.intensity * size;
  const r = 7 * size;
  drawDot(lit, x, y, 22, VIOLET, alpha * 0.8);

  for (const side of SIDES) {
    const corner = x + side * r * 0.68;
    pixelLine(lit, x, y - r, corner, y, SILVER, alpha, alpha * 0.6);
    pixelLine(lit, corner, y, x, y + r, VIOLET, alpha, alpha);
    pixelLine(lit, x + side * r, y, x + side * (r + 6), y - 2, GOLD, alpha, 0);
  }

  pixelGlint(lit, x, y, 2, SILVER, GOLD, alpha);
}

function impact(b: Brush, x: number, y: number, t: number) {
  const lit = b.lit();
  const a = b.intensity * (1 - t);
  pixelGlint(lit, x, y, Math.round(5 * (1 - t)), SILVER, VIOLET, a);
  drawDot(lit, x, y, 21, VIOLET, a);

  for (let i = -2; i <= 2; i++) {
    const px = x + i * 4 * t;
    const py = y - 4 * t * (1 - t) * (18 - Math.abs(i) * 5);
    pixelLine(lit, px, py, px - i, py + 4, i % 2 ? GOLD : SILVER, a, 0);
  }
}

function shockwave(
  b: Brush,
  cx: number,
  feet: number,
  front: boolean,
  burst: number,
) {
  const shock = (burst - STRIKE) / 0.23;

  if (shock < 0 || shock >= 1) return;
  const lit = b.lit();
  const r = 12 + 23 * Math.sqrt(shock);
  pixelArc(
    lit,
    cx,
    feet,
    r,
    r * 0.33,
    SILVER,
    b.intensity * (1 - shock),
    front,
  );

  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12;

    if (Math.sin(a) >= 0 !== front) continue;
    plot(
      lit,
      cx + r * Math.cos(a),
      feet + r * 0.33 * Math.sin(a) - shock * 14,
      GOLD,
      b.intensity * (1 - shock),
    );
  }
}

function inFront(
  back: number,
  ready: number,
  x: number,
  depth: number,
  row: number,
) {
  return (
    (depth > 0.65 && row > 0) ||
    (back > 0.65 && ready < 0.3 && Math.abs(x) > 15)
  );
}

function drawPair(
  b: Brush,
  place: AuraPlacement,
  front: boolean,
  burst: number,
  offsets: TrailingSprings["offsets"] | undefined,
  i: number,
) {
  const lit = b.lit();
  const cx = place.feetX;
  const feet = place.feetY - 2;
  const top = place.y + place.silhouette.bounds.y;
  const facing = restingPose(place.facing);
  const phase = (b.time * TAU) / 6;
  const beat = STRIKE - (2 - i) * STAGGER;
  const windup = smoothstep(i * 0.04, 0.23 + i * 0.04, burst);
  const drop = smoothstep(beat - 0.095, beat, burst);
  const recall = smoothstep(0.74 + i * 0.035, 0.93 + i * 0.035, burst);
  const ready = windup * (1 - recall);
  const depth = drop * (1 - recall);
  const landed = burst >= beat && burst < beat + 0.18;
  const shine = Math.max(0, Math.cos(phase * 2 - i * 1.1)) ** 8;
  const distance = 28 - 6 * i;
  const impactY = feet - 3 + i * 4;
  const high = top - 12 + (2 - i) * 6;
  const spin = smoothstep(0.69 + i * 0.04, 0.92 + i * 0.04, burst);

  for (const side of SIDES) {
    const spring = offsets?.[2 * i + (side + 1) / 2] ?? facing;
    const { side: trail, profile, back, stride, turn } = spring;
    const wave = Math.sin(phase * 2 - i * 0.95 + side * 0.26);
    const lagX = 5 * spring.lagX;
    const spread = 18 + i * 3 + wave * 2 + stride * (i * 3 - 1);
    const sweep = 28 - 2 * (i - 1) ** 2 + wave + stride * (i - 1);

    const guardX =
      side * (spread + (8 - spread) * profile) + trail * sweep + lagX;

    const near = inFront(back, ready, guardX, depth, i);

    if (near !== front) continue;

    const lagY = 6 * spring.lagY;
    const rest = top + (feet - top) * (0.2 + i * 0.26);

    const guardY =
      rest +
      wave * 1.6 +
      lagY +
      back * 10 +
      (profile * 2.5 + (1 - profile) * stride * 3) * (i - 1) +
      side * trail * 3.5;

    const x = cx + guardX * (1 - ready) + side * distance * ready;
    const y = guardY + (high - guardY) * ready + (impactY - 7 - high) * depth;
    const tilt = (0.33 + i * 0.38 - wave * 0.15) * (1 - stride * 0.7);
    const guardAngle = -side * (tilt + (Math.PI - 2 * tilt) * back);
    const bank = 1.03 + stride * 0.54 + (1 - i) * (0.32 - stride * 0.25);

    const aim =
      guardAngle * (1 - profile) - trail * (bank + wave * 0.07) - turn * 0.35;

    const angle = aim * (1 - ready) + side * spin * TAU;

    if (spin > 0 && spin < 1) {
      for (let j = 0; j < 17; j++) {
        const arc = angle - side * j * 0.14;
        plot(
          lit,
          x + Math.sin(arc) * 8,
          y + Math.cos(arc) * 8,
          j < 6 ? SILVER : VIOLET,
          b.intensity * Math.sin(spin * Math.PI) * (1 - j / 17),
        );
      }
    }

    if (drop > 0 && burst < beat + 0.12) {
      const streak = b.intensity * (1 - smoothstep(beat, beat + 0.12, burst));

      pixelLine(lit, x, y, x, high - 4, SILVER, streak, 0);
      pixelLine(lit, x + side, y, x + side, high, VIOLET, streak, 0);
    }

    blade(b, x, y, angle, Math.max(shine, ready - depth));

    if (landed) impact(b, x, impactY, (burst - beat) / 0.18);
  }
}

export const bladecourt: AuraKit = {
  burst: { length: 3.8, release: STRIKE },
  springStiffness: [42, 48, 28, 33, 14, 18],
  pieces(b, place, front, burst, offsets) {
    const lit = b.lit();
    const cx = place.feetX;
    const feet = place.feetY - 2;
    const top = place.y + place.silhouette.bounds.y;
    const phase = (b.time * TAU) / 6;
    const lift = smoothstep(0, 0.25, burst);
    const power = lift * (1 - smoothstep(STRIKE, 0.95, burst));
    const radius = 17 + 10 * power;
    const alpha = b.intensity * (0.45 + power * 0.5);
    pixelArc(lit, cx, feet, radius, radius * 0.33, VIOLET, alpha, front);

    if (!front) {
      drawRunes(lit, cx, feet, radius, radius * 0.33, phase, SILVER, alpha);
      const crown = top - 10 + Math.sin(phase * 2);
      seal(b, cx, crown, 0.55 + power * 0.55);

      for (const side of SIDES) {
        for (let n = 0; n < 7; n++) {
          const u = (phase / Math.PI + n * 0.025) % 1;
          const px = cx + side * (26 - 23 * u ** 3);
          const py = crown + (feet - crown) * (1 - Math.sin(Math.PI * 0.5 * u));
          plot(
            lit,
            px,
            py,
            n === 6 ? GOLD : VIOLET,
            (b.intensity * (n + 1)) / 7,
          );
        }
      }
    }

    for (let i = 0; i < 3; i++) drawPair(b, place, front, burst, offsets, i);

    shockwave(b, cx, feet, front, burst);
  },
};

export function drawTipBlades({ b, L, R, T }: TipFrame) {
  const wave = Math.sin(b.time * 2);
  blade(b, L - 4, T - 3 + wave, -0.5, (1 + wave) / 2);
  blade(b, R + 4, T - 3 - wave, 0.5, (1 - wave) / 2);
  seal(b, (L + R) / 2, T - 7, 0.85);
}
