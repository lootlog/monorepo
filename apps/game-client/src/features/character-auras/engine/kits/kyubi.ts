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
import { restingPose, type TrailingSprings } from "../physics";
import type { AuraPlacement } from "../placement";
import type { AuraKit } from "./kit";

const GOLD: Rgb = [255, 164, 34];

const FIRE: Rgb = [255, 52, 16];

const IVORY: Rgb = [255, 249, 201];

const REVEAL = 0.4;

const mask = spritePose(
  [
    "x               x",
    "xwx           xwx",
    "xwrx         xrwx",
    "xrgrx  xxx  xrgrx",
    " xrrxwwgrgwwxrrx ",
    " xwwwwwwgwwwwwwx ",
    " xwrwwwwrwwwwrwx ",
    "xwwwrrwwwwwrrwwwx",
    "xrxwwwrwwwrwwwxrx",
    " xwxxwwwgwwwxxwx ",
    " xrwggxwwwxggwrx ",
    "  xrwwwwwwwwwrx  ",
    "   xsrwwxwwrsx   ",
    "    xxwxxxwxx    ",
    "      xwswx      ",
    "       xxx       ",
  ],
  {
    x: [55, 10, 36],
    w: [255, 244, 216],
    s: [253, 167, 127],
    r: [227, 33, 54],
    g: GOLD,
  },
);

function drawMask(b: Brush, x: number, y: number, alpha: number) {
  const dim = b.dim();
  const lit = b.lit();
  dim.save();
  dim.globalAlpha = alpha;
  dim.fillStyle = "#560921";
  pixelDisc(dim, Math.round(x), Math.round(y), 9);
  mask(dim, Math.round(x), Math.round(y) + 8);
  dim.restore();

  for (const side of [-1, 1]) {
    const end = x + side * 11 + Math.sin(b.time * 4 + side) * 2;
    pixelLine(dim, x + side * 7, y, end, y + 6, GOLD, alpha, alpha);
    pixelLine(dim, end, y + 7, end, y + 10, FIRE, alpha, alpha * 0.3);
    pixelGlint(lit, end, y + 6, 1, IVORY, GOLD, alpha);
    plot(lit, x + side * 4, y + 2, GOLD, alpha);
  }

  drawDot(lit, x, y - 3, 5, FIRE, alpha * 0.65);
}

function tail(
  b: Brush,
  x: number,
  y: number,
  dx: number,
  dy: number,
  root: number,
  curl: number,
  width: number,
  glow: number,
) {
  const ctx = b.dim("transformed");
  const h = Math.hypot(dx, dy);
  const mid = h * 0.65;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(dx, -dy));
  ctx.globalAlpha = b.intensity;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(root, -mid * 0.6, curl - width * 1.8, -mid, 0, -h);
  ctx.bezierCurveTo(curl + width * 1.8, -mid, root, -mid * 0.6, 0, 0);
  ctx.closePath();
  ctx.fillStyle = "#b50935";
  ctx.strokeStyle = "#640e36";
  ctx.lineWidth = 2;
  ctx.lineJoin = "round";
  ctx.stroke();
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = "#ff4620";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(root - width, -mid * 0.6, curl - width, -mid, 0, -h);
  ctx.lineTo(width * 2, -h);
  ctx.bezierCurveTo(curl + width * 0.48, -mid, root, -mid * 0.6, 0, 0);
  ctx.fill();
  ctx.fillStyle = "#ffb532";
  ctx.beginPath();
  ctx.moveTo(-2 * width, -h);
  ctx.lineTo(curl * 0.24, -h * 0.48);
  ctx.lineTo(width, -h);
  ctx.fill();
  ctx.fillStyle = "#fff2bc";
  ctx.beginPath();
  ctx.moveTo(-width * 2, -h);
  ctx.lineTo(-width * 0.7, -h * 0.75);
  ctx.lineTo(-width * 0.25, -h * 0.83);
  ctx.lineTo(width * 0.18, -h * 0.69);
  ctx.lineTo(width * 1.8, -h);
  ctx.fill();
  ctx.restore();
  drawDot(
    b.lit(),
    x + dx,
    y + dy,
    9 + glow * 6,
    FIRE,
    (0.32 + glow * 0.55) * b.intensity,
  );

  if (glow > 0)
    pixelGlint(b.lit(), x + dx, y + dy, 3, IVORY, GOLD, glow * b.intensity);
}

function foxfire(b: Brush, x: number, y: number, phase: number, alpha: number) {
  const lit = b.lit();
  drawDot(lit, x, y, 14, FIRE, alpha * 0.7);

  for (let i = 0; i < 8; i++) {
    const length = i / 8;
    const px = x + Math.sin(phase - i * 0.65) * length * 2.6;
    plot(lit, px, y - i, i < 4 ? IVORY : GOLD, alpha);
    plot(lit, px + 1, y - i, GOLD, alpha * (1 - length));
    plot(lit, px - 1, y - i, FIRE, alpha * (1 - length));
  }
}

function drawTails(
  b: Brush,
  place: AuraPlacement,
  phase: number,
  burst: number,
  offsets?: TrailingSprings["offsets"],
) {
  const facing = restingPose(place.facing);
  const x = place.feetX + facing.side * 5;
  const y = place.feetY - (facing.angle === 0 ? 10 : 16);
  const height = place.feetY - place.y - place.silhouette.bounds.y;

  for (let i = -4; i <= 4; i++) {
    const delay = Math.abs(i) * 0.035;

    const open =
      smoothstep(0.2 + delay, 0.39 + delay, burst) *
      (1 - smoothstep(0.7 + delay, 0.86 + delay, burst));

    const glow = Math.max(0, 1 - Math.abs(burst - REVEAL - delay) * 12);
    const wave = phase * 1.6 + i * 0.79;
    const offset = offsets?.[i + 4] ?? facing;
    const { angle: heading, side, profile, back, turn } = offset;
    const stride = offset.stride * (1 - open * 0.7);
    const lagX = 8 * offset.lagX;
    const lagY = 10 * offset.lagY;

    const ripple = phase * 3.2 + i * 0.26;

    const tilt =
      heading -
      side * (0.43 - 0.16 * stride) +
      Math.sin(ripple) * stride * 0.12;

    const spread =
      0.41 - 0.049 * open - profile * (0.19 - 0.08 * open) - back * 0.09;

    const angle =
      tilt + i * spread * (1 - 0.42 * stride) + Math.sin(wave) * 0.058;

    const length = 26 + open * 8 + Math.cos(wave) * 2;

    const reach =
      length +
      profile * (6 + stride * 3) -
      (i % 2 === 0 ? 0 : (profile + back) * (2 + stride * 4));

    const rise = height - 9 + open * 24;
    const drop = 29 + open * 5;

    const vertical =
      rise + (drop - rise) * back + profile * profile * (34 + open * 6 - rise);

    const sin = Math.sin(angle);
    const cos = Math.cos(angle);
    const dx = sin * reach + lagX;
    const dy = -cos * vertical - Math.sin(wave * 1.4) * 2 + lagY;
    const bend = lagX * cos + lagY * sin;
    const sway = Math.sin(wave) * 8 + i * 2.2;

    const root =
      -sway + turn * 18 + stride * (Math.sin(ripple + 2.2) * 12 - side * 4);

    const curl =
      sway +
      bend * 0.5 +
      side * (5 + stride * 6) +
      Math.sin(ripple + 1.1) * stride * 9;

    const spark = (b.time * 0.92 + (i + 4) * 0.35) % 1;
    plot(
      b.lit(),
      x + dx * (1 + 0.12 * spark),
      y + dy - spark * 10,
      GOLD,
      b.intensity * (1 - spark),
    );
    tail(
      b,
      x,
      y,
      dx,
      dy,
      root,
      curl,
      4.4 + open - profile * stride * 0.6,
      glow,
    );
  }
}

export const kyubi = {
  burst: { length: 3.5, release: REVEAL },
  springStiffness: [14, 21, 28, 38, 48, 42, 32, 24, 17],
  pieces(b, place, front, burst, offsets) {
    const { bounds } = place.silhouette;
    const x = place.feetX;
    const y = place.feetY - 5;
    const top = place.y + bounds.y;
    const phase = (b.time * TAU) / 4;

    const reveal =
      smoothstep(0.31, REVEAL, burst) * (1 - smoothstep(0.74, 0.93, burst));

    const gather =
      smoothstep(0, REVEAL, burst) * (1 - smoothstep(0.7, 1, burst));

    const maskY = top - 13 + Math.sin(phase * 2) * 1.5;

    if (front === (place.facing === "up"))
      drawTails(b, place, phase, burst, offsets);

    for (let i = 0; i < 3; i++) {
      const angle = phase + (i * TAU) / 3 + gather * Math.PI;
      const depth = Math.sin(angle);

      if (depth > 0 !== front) continue;
      const radius = (29 + 2 * Math.sin(phase * 2 + i)) * (1 - gather ** 2);
      const px = x + Math.cos(angle) * radius;
      const py = y + (maskY - y) * gather + (depth * 8 + 1) * (1 - gather);
      const alpha = b.intensity * (1 - reveal);
      foxfire(b, px, py, angle * 5, alpha);

      for (let j = 1; j <= 16; j++) {
        const trail = angle - j * 0.054;
        plot(
          b.lit(),
          x + Math.cos(trail) * radius,
          py + (Math.sin(trail) - depth) * 8 + j * 0.11,
          j > 3 ? FIRE : GOLD,
          alpha * (1 - j / 17),
        );
      }
    }

    if (front && reveal > 0)
      drawMask(b, x, maskY + (1 - reveal) * 5, reveal * b.intensity);
  },
} satisfies AuraKit;

export function drawTipKyubi({ b, L, T, W, a }: TipFrame) {
  drawMask(b, L + W / 2, T - 10, a);

  for (const side of [-1, 1])
    foxfire(b, L + W / 2 + side * 20, T - 4, b.time * 5 + side, a);
}
