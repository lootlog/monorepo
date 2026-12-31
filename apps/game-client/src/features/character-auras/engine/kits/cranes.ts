import type { Brush, TipFrame } from "../decor";
import { smoothstep, TAU, type Rgb } from "../math";
import {
  drawDot,
  pixelDisc,
  pixelGlint,
  pixelLine,
  plot,
  spritePose,
} from "../paint";
import { restingPose } from "../physics";
import type { AuraPlacement } from "../placement";
import type { AuraKit } from "./kit";

const IVORY: Rgb = [255, 249, 222];

const VERMILION: Rgb = [249, 53, 38];

const GOLD: Rgb = [255, 178, 73];

const PAPER = {
  x: [36, 20, 42],
  s: [152, 74, 106],
  p: [251, 197, 149],
  w: IVORY,
  r: VERMILION,
  g: GOLD,
} as const;

const SIDES = [-1, 1] as const;

const FLOCK_SIZE = 5;

const MERGE = 0.47;

const SPLIT = 0.74;

const talisman = spritePose(
  [
    "  xxx  ",
    " xgrgx ",
    "xwwwwwx",
    "xwrwrpx",
    "xwrrrpx",
    "xwwrwpx",
    "xwxwxpx",
    "xwwxwpx",
    "xwxxxpx",
    "xwwwwpx",
    "xrrrrrx",
    "xggggsx",
    " xxxxx ",
  ],
  PAPER,
);

const folded = spritePose(
  [
    "    x    ",
    "   xwx   ",
    "  xwwpx  ",
    " xwwrppx ",
    "xwwrrrpsx",
    " xprgrsx ",
    "  xprsx  ",
    "   xpx   ",
    "    x    ",
  ],
  PAPER,
);

const body = spritePose(
  [
    "                   xxxx      ",
    "                  xrrrrx     ",
    "                 xwwwxxxx    ",
    "                xwwwxxggxx   ",
    "                xwwpx  xxxx  ",
    "               xwwpx      xx ",
    "xx            xwwpx          ",
    " xrrxxx      xwwpx           ",
    "  xwrpgxxxxxxwwpx            ",
    "   xwwwwwwwwwwpx             ",
    "    xppwwppwwpx              ",
    "     xsppwrwpx               ",
    "      xssgrsx                ",
    "        xrsx                 ",
    "          x                  ",
  ],
  PAPER,
);

const pinion = spritePose(
  [
    "xx              ",
    " xrrx           ",
    " xrrrxx         ",
    "  xwrrrxx       ",
    "  xwwpgrrx      ",
    "   xwwppwrx     ",
    "    xwwppwwx    ",
    "    xpwwppwwx   ",
    "     xpwwppwwx  ",
    "      xpwwppwwx ",
    "      xspwwppwwx",
    "       xrppwwppx",
    "        xrggpppx",
    "          xrsxx ",
  ],
  PAPER,
);

const neck = spritePose(
  [
    "          xxxx       ",
    "         xrrrrx      ",
    "        xwwwwxxx     ",
    "       xwwwxwpgxxx   ",
    "       xwppxx  xxx   ",
    "      xwwpx          ",
    "      xwppx          ",
    "      xwwpx          ",
    "      xpwwpx         ",
    "      xspwwpx        ",
    "       xppwwpx       ",
    "       xwppwwx       ",
    "      xwwwwwwpx      ",
    "     xwwppwwpppx     ",
    "     xppwrgrwppx     ",
    "      xpswrwssx      ",
    "       xsspssx       ",
    "        xxpxx        ",
    "         xgx         ",
    "          x          ",
  ],
  PAPER,
);

const wing = spritePose(
  [
    "                       xxx",
    "                    xxxrxx",
    "                 xxxwrrxx ",
    "              xxxwwwrrxx  ",
    "           xxxwwwwwrrxx   ",
    "         xxwwwwwwwrrxx    ",
    "       xxwwwwwwppprxx     ",
    "     xxwwwwwpppwwpxx      ",
    "    xwwwwpppwwwppsx       ",
    "   xwwpppwwwppssrx        ",
    "  xwppwwwppsssrrxx        ",
    " xppwwwppsswrrrxx         ",
    "xwwwwppswgrrrxx           ",
    "xwwppsggrrxxx             ",
    "xpsrrrxxxx                ",
    "xsxxxx                    ",
    "xx                        ",
  ],
  PAPER,
);

function paperBird(
  b: Brush,
  x: number,
  y: number,
  direction: number,
  beat: number,
  open: number,
  bank: number,
  alpha: number,
) {
  const ctx = b.dim();
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(direction, 1);
  ctx.rotate(bank + (1 - open) * 0.28);
  ctx.globalAlpha = Math.min(1, alpha);

  if (open < 0.32) {
    ctx.scale(1, 1 - open * 0.9);
    talisman(ctx, 0, 7);
  } else if (open < 0.9) {
    folded(ctx, 0, 5);
  } else {
    ctx.save();
    ctx.scale(-0.72, (0.52 + 0.56 * Math.sin(beat - 1.15)) * open);
    pinion(ctx, -7, 0);
    ctx.restore();
    body(ctx, 0, 6);
    ctx.scale(1, (0.26 + 0.87 * Math.sin(beat)) * open);
    pinion(ctx, -7, 0);
  }

  ctx.restore();
  const spark = 1 - Math.abs(0.6 - open) * 3;

  if (spark > 0)
    pixelGlint(b.lit(), x, y, 3, IVORY, GOLD, spark * alpha * 0.46);
}

function sun(b: Brush, x: number, y: number, radius: number, alpha: number) {
  const ctx = b.dim();
  ctx.save();
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.fillStyle = "#ffb249";
  pixelDisc(ctx, x, y, radius + 1);
  ctx.fillStyle = "#f23528";
  pixelDisc(ctx, x, y, radius);
  ctx.fillStyle = "#ffb249";
  const wind = Math.round(Math.sin(b.time * 2) * 3);
  ctx.fillRect(x - radius - 7 + wind, y + 2, radius + 4, 1);
  ctx.fillRect(x + 2 + wind, y - 3, radius + 8, 1);
  ctx.fillStyle = "#c92726";
  ctx.fillRect(x - radius - 12 + wind, y + 4, radius + 5, 1);
  ctx.fillRect(x + radius + 2 + wind, y - 5, 5, 1);
  ctx.restore();
  drawDot(b.lit(), x, y, radius * 3.5, VERMILION, alpha * 0.21);
}

function greatCrane(
  b: Brush,
  x: number,
  y: number,
  burst: number,
  spread: number,
  pose: ReturnType<typeof restingPose>,
) {
  const alpha = b.intensity * Math.sqrt(spread);
  const beat = (burst - MERGE) * 31;
  const sweep = Math.sin(beat) * 0.4 + (1 - spread) * 0.74;
  const dim = b.dim();
  const lit = b.lit();

  for (const side of SIDES) {
    const tilt = sweep + side * (pose.turn * 0.37 + pose.side * 0.13);
    const reach = 0.32 + spread;
    dim.save();
    dim.imageSmoothingEnabled = false;
    dim.globalAlpha = Math.min(1, alpha);
    dim.translate(x + side * 2, y + 1);
    dim.scale(side, 1);
    dim.rotate(tilt);
    dim.scale(reach, 1);
    wing(dim, 13, 2);
    dim.restore();
    const u = 25 * reach;
    const px = x + side * (2 + u * Math.cos(tilt) + 13 * Math.sin(tilt));
    const py = y + 1 + u * Math.sin(tilt) - 13 * Math.cos(tilt);
    pixelGlint(lit, px, py, 2, IVORY, GOLD, alpha * (1 - Math.sin(beat)) * 0.5);

    for (let i = 0; i < 6; i++) {
      const t = (b.time * 0.85 + i / 6) % 1;

      const dx =
        x + side * (22 + Math.sin(beat - t * 5 + i) * 6) + pose.lagX * t * 6;

      const dy = y + t * 34;
      const light = i % 2 ? GOLD : IVORY;
      pixelLine(lit, dx, dy, dx + side * 2, dy - 1, light, alpha * (1 - t), 0);
    }
  }

  dim.save();
  dim.globalAlpha = Math.min(1, alpha);
  dim.translate(x, y);
  dim.scale(pose.side > 0.5 ? -1 : 1, 1);
  neck(dim, 0, 6);
  dim.restore();
  pixelGlint(lit, x, y, 2, IVORY, GOLD, alpha);
}

function ink(
  b: Brush,
  x: number,
  y: number,
  phase: number,
  width: number,
  height: number,
  alpha: number,
) {
  const ctx = b.dim();
  const lit = b.lit();
  const tx = x - width * Math.sin(2 * phase);
  const ty = y + height * Math.cos(phase);
  const end = phase - 0.61;
  const ex = tx + width * Math.sin(2 * end);
  const ey = ty - height * Math.cos(end);
  const midX = tx + width * Math.sin(phase + end);
  const midY = ty - height * Math.cos((phase + end) / 2);
  const kx = 2 * midX - (x + ex) / 2;
  const ky = 2 * midY - (y + ey) / 2;
  const d = Math.max(1, Math.hypot(x - ex, y - ey));
  const nx = (y - ey) / d;
  const ny = (ex - x) / d;
  ctx.save();
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.fillStyle = "#170e22";
  ctx.beginPath();
  ctx.moveTo(x + nx * 2, y + ny * 2);
  ctx.quadraticCurveTo(kx + nx * 3, ky + ny * 3, ex, ey);
  ctx.quadraticCurveTo(kx - nx * 3, ky - ny * 3, x - nx * 2, y - ny * 2);
  ctx.fill();
  ctx.fillStyle = "#f43b24";
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(kx - nx * 4, ky - ny * 4, ex - nx, ey - ny);
  ctx.quadraticCurveTo(kx, ky, x, y);
  ctx.fill();
  ctx.restore();

  for (let n = 0; n < 10; n++) {
    const t = (b.time * 1.1 + n * 0.1) % 1;
    const a = phase - t * 0.69;
    const dust = n % 3 === 0;
    const drift = dust ? 4 * Math.sin(n * 7 - t * 4) : 1;
    const px = tx + width * Math.sin(2 * a) + nx * drift;
    const py = ty - height * Math.cos(a) + ny * drift;
    plot(lit, px, py, dust ? GOLD : VERMILION, alpha * (1 - t * 0.6));

    if (n === 0) pixelGlint(lit, px, py, 1, IVORY, GOLD, alpha * (1 - t));
  }
}

function flight(
  b: Brush,
  place: AuraPlacement,
  front: boolean,
  burst: number,
  pose: ReturnType<typeof restingPose>,
  i: number,
  cx: number,
  cy: number,
) {
  const { side, back, stride, turn, lagX, lagY } = pose;
  const delay = i * 0.018;
  const rise = smoothstep(0.13 + delay, MERGE, burst);
  const split = smoothstep(SPLIT - 0.03, 0.92 + delay, burst);
  const gather = rise * (1 - split);

  if (gather === 1) return;

  const phase =
    (b.time * TAU) / 6 +
    (i * TAU) / FLOCK_SIZE +
    (rise + split) * Math.PI +
    turn * 0.27 +
    side * 0.24 +
    back * 0.35 +
    0.1 * Math.sin((b.time * TAU) / 3 + i * 1.6);

  const high = Math.cos(phase);
  const sweep = Math.sin(2 * phase);

  if (front && (high >= -0.32 || gather >= 0.2)) return;

  const beat = b.time * TAU + i * 2.8 + stride - turn * 2;
  const radius = 32 - stride * 3 - pose.profile * 3 + Math.sin(phase) * 2;
  const height = (place.feetY - place.y - place.silhouette.bounds.y) * 0.5 + 6;
  const dx = radius * sweep + side * (8 + stride * 3) + lagX * 6;

  const dy =
    -height * high +
    back * 4 +
    lagY * 7 -
    Math.sin(beat - 0.6) * 2 +
    (turn * 10 + side * 5) * sweep;

  const rest = 1 - gather;
  const x = (place.feetX + dx) * rest + cx * gather;
  const y = (place.feetY - 24 + dy) * rest + cy * gather;
  const near = high < -0.32 && gather < 0.2 && y > place.feetY - 15;
  const inkInFront = high < -0.78 && gather < 0.11 && y > place.feetY - 6;

  if (front !== near && front !== inkInFront) return;

  const direction = Math.cos(phase * 2) > 0 ? 1 : -1;
  const fold = Math.max(0, Math.sin(phase));

  const open =
    1 -
    smoothstep(0.51, 0.69, fold) * (1 - smoothstep(0.75, 0.92, fold)) * rest;

  const bank = Math.sin(phase) * direction * 0.32 + turn * 0.31 - stride * 0.14;
  const alpha = b.intensity * (1 - gather ** 9);

  if (front === inkInFront)
    ink(b, x, y, phase, radius * (1 - 0.6 * gather), height, alpha);

  if (front === near) paperBird(b, x, y, direction, beat, open, bank, alpha);
}

export const cranes: AuraKit = {
  burst: { length: 4.7, release: MERGE },
  springStiffness: [46, 26, 13, 32, 19, 38],
  pieces(b, place, front, burst, offsets) {
    const pose = offsets?.[FLOCK_SIZE] ?? restingPose(place.facing);

    const spread =
      smoothstep(MERGE - 0.1, MERGE + 0.02, burst) *
      (1 - smoothstep(SPLIT - 0.03, SPLIT + 0.08, burst));

    const x = Math.round(place.feetX + pose.side * 5 + pose.lagX * 4);

    const y = Math.round(
      place.y +
        place.silhouette.bounds.y -
        10 +
        Math.sin(b.time * 4) * 2 +
        pose.lagY * 3,
    );

    if (!front)
      sun(
        b,
        x,
        y - Math.round(5 * spread),
        Math.round(6 + 6 * spread),
        b.intensity,
      );

    for (let i = 0; i < FLOCK_SIZE; i++)
      flight(b, place, front, burst, offsets?.[i] ?? pose, i, x, y);

    if (spread > 0 && !front) greatCrane(b, x, y, burst, spread, pose);
  },
};

export function drawTipCranes({ b, L, T, W, a }: TipFrame) {
  const center = Math.round(L + W / 2);
  sun(b, center, T - 8, 6, a);

  for (const side of SIDES) {
    const phase = (b.time * TAU) / 6 + side * 0.25;
    const sweep = Math.cos(phase);
    const x = center + side * sweep * (W / 2 + 5);
    const y = T - 11 + Math.sin(phase) * side * 3;
    const open = 1 - smoothstep(0.82, 0.99, Math.abs(sweep));
    paperBird(
      b,
      x,
      y,
      Math.sin(phase) > 0 ? -side : side,
      phase * 7,
      open,
      side * sweep * 0.2,
      a,
    );
  }
}
