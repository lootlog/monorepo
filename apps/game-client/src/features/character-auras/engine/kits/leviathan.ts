import type { Brush, TipFrame } from "../decor";
import { drawPearl } from "../dragon";
import { drawWaves, splash } from "../koi";
import { envelope, smoothstep, TAU, type Rgb } from "../math";
import {
  drawDot,
  pixelArc,
  pixelDisc,
  pixelGlint,
  pixelLine,
  plot,
  spritePose,
} from "../paint";
import { restingPose, type TrailingSprings } from "../physics";
import { span, type AuraKit } from "./kit";

const JADE: Rgb = [27, 249, 198];

const MINT: Rgb = [194, 255, 224];

const FIN: Rgb = [24, 126, 201];

const AMBER: Rgb = [255, 199, 61];

const BREACH = 0.19;

const DIVE = 0.65;

const CREST = (BREACH + DIVE) / 2;

const LENGTH = 5;

const SEGMENTS = 38;

const RADIUS = 24;

const TAIL_DELAY = 0.22;

const head = spritePose(
  [
    "gx              ",
    " gggx           ",
    "  xwwgx         ",
    "jj xsggx        ",
    " wpjjjjjxx      ",
    "  jsswwwjjx     ",
    "xjjpsxxxsspxxxx ",
    "  xjpsagxjjjwjpx",
    " xppspxxxpppppxx",
    "xwjxwwwwwxxxxx  ",
    "    xxxxx       ",
  ],
  {
    x: [6, 25, 55],
    p: [12, 72, 99],
    s: [12, 154, 151],
    j: JADE,
    w: MINT,
    g: AMBER,
    a: [255, 80, 14],
  },
);

function maw(
  b: Brush,
  x: number,
  y: number,
  tilt: number,
  facing: number,
  gape: number,
  alpha: number,
) {
  const ctx = b.dim("transformed");
  const lit = b.lit();
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(facing, 1);
  ctx.rotate(tilt);
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = alpha;
  head(ctx, 0, 3);
  ctx.rotate(0.08 + gape * 0.43);
  ctx.fillStyle = "#062744";
  ctx.fillRect(-2, 1, 10, 3);
  ctx.fillStyle = "#afffda";
  ctx.fillRect(0, 2, 7, 1);
  ctx.fillRect(6, 1, 1, 1);
  ctx.restore();

  const dx = Math.cos(tilt) * facing;
  const dy = Math.sin(tilt);
  drawDot(lit, x, y, 14, JADE, alpha * 0.19);

  for (const side of [-1, 1]) {
    for (let i = 0; i < 17; i++) {
      const along = 6 - i;

      const across =
        side *
        (Math.sin(i * 0.17) * 6 + Math.sin(b.time * 4 - i * 0.4) * i * 0.15);

      plot(
        lit,
        x + along * dx - across * dy * facing,
        y + along * dy + across * dx * facing,
        i < 3 ? MINT : JADE,
        alpha * 0.65 * (1 - i / 17),
      );
    }
  }
}

function drawScale(
  b: Brush,
  x: number,
  y: number,
  i: number,
  nx: number,
  ny: number,
  alpha: number,
  shimmer: number,
) {
  const ctx = b.dim();
  const lit = b.lit();
  const r = Math.round(3.4 - 2.8 * (i / SEGMENTS) ** 2);
  const sx = Math.round(x);
  const sy = Math.round(y);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = "#062544";
  pixelDisc(ctx, sx, sy, r + 1);
  ctx.fillStyle = i % 4 === 1 ? "#156484" : "#059996";
  pixelDisc(ctx, sx, sy, r);
  ctx.globalAlpha = 1;

  plot(lit, sx - nx * r, sy - ny * r, MINT, alpha * 0.65);

  if (i % 4 === 0) {
    const length = i === SEGMENTS - 2 ? 5 : r + 1;
    const px = x + nx * r;
    const py = y + ny * r;
    const tx = px + (nx + ny * 0.8) * length;
    const ty = py + (ny - nx * 0.8) * length;
    pixelLine(lit, px, py, tx, ty, FIN, alpha, alpha * 0.6);
    pixelLine(lit, px - ny * 2, py + nx * 2, tx, ty, JADE, alpha, alpha * 0.8);
    plot(lit, tx, ty, AMBER, alpha);
  }

  if (shimmer > 0) pixelGlint(lit, x, y, 2, MINT, AMBER, alpha * shimmer);
}

function pearlChase(
  b: Brush,
  x: number,
  y: number,
  height: number,
  burst: number,
  direction: number,
) {
  if (burst <= 0 || burst >= CREST + 0.075) return;
  const lit = b.lit();
  const rise = smoothstep(0, 0.32, burst);
  const py = y - rise * (height + 1);
  const px = x - direction * Math.sin(Math.PI * rise) * 16;

  if (burst < CREST) drawPearl(b, px, py);
  const flash = Math.max(0, 1 - Math.abs(burst - CREST) / 0.075);
  drawDot(
    lit,
    px,
    py,
    12 + flash * 11,
    AMBER,
    (0.29 + flash * 0.31) * b.intensity,
  );
  pixelGlint(lit, px, py, 7 * flash, MINT, AMBER, flash * b.intensity);
}

function swim(
  b: Brush,
  x: number,
  y: number,
  front: boolean,
  underwater: number,
  facing: ReturnType<typeof restingPose>,
  offsets?: TrailingSprings["offsets"],
) {
  const phase = (b.time * TAU) / LENGTH;
  const surface = 1 - underwater;
  const alpha = surface * b.intensity;

  for (let i = SEGMENTS; i >= 0; i--) {
    const s = i / SEGMENTS;
    const offset = offsets?.[i] ?? facing;
    const { side, profile, back, stride } = offset;
    const angle = phase - s * Math.PI;
    const z = Math.sin(angle);

    const depth =
      z * (1 - profile) + back * 0.8 - profile * Math.cos(s * Math.PI);

    if (depth > 0 !== front) continue;

    const wave = b.time * 3.6 - s * 7.8;
    const coil = Math.cos(angle);
    const sway = Math.sin(wave) * (4 + 5 * s);
    const behind = 22 + s * (5 + 6 * stride) + Math.sin(s * TAU) * 5 + sway;
    const lift = (1 - s) * (37 - stride * 6) + Math.cos(wave) * 3;
    const circle = 14 - z * 14 + Math.sin(angle * 3 + b.time * 2) * 4;
    const rise = (circle - back * 16) * (1 - profile) + lift * profile;
    const dx = (1 - profile) * RADIUS * coil + side * behind;
    const lagX = 6 * offset.lagX;
    const lagY = 7 * offset.lagY;
    const px = x + dx + lagX;
    const py = y - surface * (rise - lagY);

    if (i === 0) {
      const tilt = Math.atan2(14 * coil, RADIUS * Math.abs(z));
      const direction = profile > 0.5 ? -Math.sign(side) : z > 0 ? -1 : 1;

      maw(
        b,
        px,
        py,
        tilt * (1 - profile) - profile * (0.25 + 0.2 * Math.sin(wave)),
        direction,
        0.2,
        alpha,
      );
    } else {
      drawScale(
        b,
        px,
        py,
        i,
        coil * (1 - profile) + side,
        z * (1 - profile) - Math.cos(wave) * profile * 0.7,
        alpha,
        Math.max(0, 1 - Math.abs((b.tick % 32) * 2 - i) / 2),
      );
    }
  }
}

function leap(
  b: Brush,
  x: number,
  y: number,
  front: boolean,
  height: number,
  burst: number,
  direction: number,
  offsets?: TrailingSprings["offsets"],
) {
  if (burst < BREACH || burst > DIVE + TAIL_DELAY) return;

  for (let i = SEGMENTS; i >= 0; i--) {
    const t = burst - (i * TAIL_DELAY) / SEGMENTS;

    if (t < BREACH || t > DIVE) continue;
    const u = span(t, BREACH, DIVE);
    const angle = u * Math.PI;

    if ((u < 0.15 || u > 0.85) !== front) continue;
    const arc = Math.sin(angle);
    const trail = offsets?.[i];
    const follow = (arc * i) / SEGMENTS;

    const px =
      x +
      direction * (Math.sin(angle * 4) * 3 - RADIUS * Math.cos(angle)) +
      follow * 6 * (trail?.lagX ?? 0);

    const py = y - height * arc + follow * 6 * (trail?.lagY ?? 0);

    const alpha = envelope(u, 0.042, 0.042) * b.intensity;

    if (i === 0) {
      const bite = smoothstep(0.2, 0.44, u) * (1 - smoothstep(0.46, 0.51, u));

      maw(b, px, py, (u - 0.5) * 2.7, direction, bite, alpha);
    } else {
      const shine = Math.max(0, 1 - Math.abs(t - CREST + i * 0.002) * 55);
      drawScale(b, px, py, i, -direction * Math.cos(angle), -arc, alpha, shine);
    }
  }
}

export const leviathan: AuraKit = {
  burst: { length: LENGTH, release: CREST },
  springStiffness: Array.from(
    { length: SEGMENTS + 1 },
    (_, i) => 56 - (44 * i) / SEGMENTS,
  ),
  pieces(b, place, front, burst, offsets, burstFacing) {
    const direction = burstFacing === "left" ? -1 : 1;
    const x = place.feetX;
    const y = place.feetY - 2;
    const height = y - place.y - place.silhouette.bounds.y + 14;
    const phase = (b.time * TAU) / LENGTH;
    const lit = b.lit();

    const surge =
      smoothstep(0, BREACH, burst) * (1 - smoothstep(DIVE, 1, burst));

    pixelArc(
      lit,
      x,
      y,
      RADIUS,
      7,
      JADE,
      (0.32 + surge * 0.5) * b.intensity,
      front,
    );

    for (let i = 0; i < 4; i++) {
      const angle = phase * 2 + (i * TAU) / 4;

      if (Math.sin(angle) > 0 !== front) continue;

      for (let j = 0; j < 20; j++) {
        const a = angle - j * 0.05;
        const r = 28 - j * 0.35;
        plot(
          lit,
          x + Math.cos(a) * r,
          y + Math.sin(a) * r * 0.31,
          j < 3 ? MINT : JADE,
          b.intensity * (1 - j / 20),
        );
      }
    }

    if (front) {
      splash(b, x - direction * RADIUS, y, (burst - BREACH) * LENGTH, JADE);
      splash(b, x + direction * RADIUS, y, (burst - DIVE) * LENGTH, JADE);
    }

    const underwater =
      smoothstep(0, 0.15, burst) *
      (1 - smoothstep(DIVE + TAIL_DELAY, 1, burst));

    if (underwater < 1)
      swim(b, x, y, front, underwater, restingPose(place.facing), offsets);

    if (!front) pearlChase(b, x, y, height, burst, direction);

    leap(b, x, y, front, height, burst, direction, offsets);
  },
};

export function drawTipLeviathan(frame: TipFrame) {
  drawWaves(frame);
  const { b, L, R, B, a } = frame;
  const phase = (b.time * TAU) / LENGTH;
  const x = (L + R) / 2;
  const y = B + 13;
  const dx = Math.sin(phase) * 12;

  for (let i = SEGMENTS; i > 0; i--) {
    drawScale(
      b,
      x + dx - i * 1.6,
      y + Math.sin(i * 0.3 + phase) * 3,
      i,
      0,
      -1,
      a,
      0,
    );
  }

  maw(b, x + dx, y, 0, 1, 0.5 + Math.cos(phase) * 0.5, a);
  drawPearl(b, x + dx + 14, y);
}
