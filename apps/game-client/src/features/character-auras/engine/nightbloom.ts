import type { Brush, TipFrame } from "./decor";
import { smoothstep, TAU, type Rgb } from "./math";
import { pixelGlint, plot, spritePose } from "./paint";
import type { AuraPlacement } from "./placement";

const COLORS = {
  x: [44, 25, 68],
  v: [135, 57, 118],
  r: [246, 94, 139],
  p: [255, 171, 168],
  g: [255, 192, 69],
  w: [255, 250, 203],
  t: [102, 235, 208],
  l: [27, 147, 145],
} satisfies Record<string, Rgb>;

const bud = spritePose(
  ["  p  ", " prp ", " vrv ", "  l t", "t ltl", " ltl "],
  COLORS,
);

const opening = spritePose(
  ["  p p  ", " pwrwp ", " prvpr ", "  vrv  ", "t  l  t", " ltltt ", "  ltl  "],
  COLORS,
);

const flower = spritePose(
  [
    "   p   p   ",
    "  prp pvp  ",
    "pwrrwwwrrwp",
    " prrwgwrrp ",
    "  vprrrpv  ",
    " t vvvvv t ",
    "  lttltll  ",
    "    ltl    ",
  ],
  COLORS,
);

const spread = spritePose(
  [
    "ww         ww",
    "wgtw  g  wtgw",
    "wtxltgxgtlxtw",
    " tlttgwgttlt ",
    "  ltwwgwwtl  ",
    "  wgtgxgtgw  ",
    "   wt x tw   ",
    "   t     t   ",
    "  g       g  ",
  ],
  COLORS,
);

const raised = spritePose(
  [
    " w     w ",
    " gw   wg ",
    " ttw wtt ",
    " lxtgtxl ",
    " ltwgwtl ",
    "  wtxtw  ",
    "  gtxtg  ",
    "  w   w  ",
    "  t   t  ",
  ],
  COLORS,
);

const folded = spritePose(
  ["  w  ", " wt  ", " gtg ", " ltw ", " lgw ", "  x  ", "  t  ", "  g  "],
  COLORS,
);

function moth(b: Brush, x: number, y: number, alpha: number) {
  if (alpha <= 0) return;
  const ctx = b.dim();
  const flap = Math.cos(b.time * TAU * 2);
  const wings = flap > 0.65 ? spread : flap < -0.65 ? folded : raised;
  ctx.save();
  ctx.globalAlpha = alpha * b.intensity;
  wings(ctx, Math.round(x), Math.round(y) + 4);
  ctx.restore();
}

function blossom(b: Brush, x: number, y: number, age: number) {
  if (age < 0 || age >= 2.6) return;
  const open = smoothstep(0.35, 1.15, age) * (1 - smoothstep(1.6, 2.4, age));

  const alpha =
    b.intensity * smoothstep(0, 0.4, age) * (1 - smoothstep(2.2, 2.6, age));

  const petals = open > 0.75 ? flower : open > 0.2 ? opening : bud;
  const ctx = b.dim();
  ctx.save();
  ctx.globalAlpha = alpha;
  petals(ctx, x, y);
  ctx.restore();
  plot(b.lit(), x, y - 5, COLORS.g, alpha);
}

export function drawNightbloom(b: Brush, place: AuraPlacement, front: boolean) {
  const t = b.time % 8;
  const cx = Math.round(place.feetX);
  const ground = Math.round(place.feetY) + 3;
  const radius = 11;

  if (front) {
    blossom(b, cx - radius, ground, t - 0.65);
    blossom(b, cx + radius, ground, t - 5.4);

    if (t >= 7.3 || t < 1.6) {
      const age = t >= 7.3 ? t - 8 : t;
      const drift = smoothstep(0, 1.6, age);

      const alpha =
        smoothstep(-0.7, -0.3, age) *
        (1 - smoothstep(1.3, 1.6, age)) *
        b.intensity;

      const x = cx + radius * (1 - 2 * drift);
      const y = ground - 5 + 8 * Math.sin(Math.PI * drift);
      pixelGlint(b.lit(), x, y, 1, COLORS.w, COLORS.g, alpha);
      plot(b.lit(), x + 2, y - 2, COLORS.g, alpha * 0.65);
    }

    return;
  }

  if (t < 1.6 || t > 6.9) return;
  const lift = smoothstep(1.6, 3.8, t);
  const drop = smoothstep(4.7, 6.9, t);
  const cross = smoothstep(3.2, 5.3, t);
  const altitude = lift - drop;
  const top = place.y + place.silhouette.bounds.y - 8;
  const y = ground - 5 + (top - ground + 5) * altitude;

  const x =
    cx + (2 * cross - 1) * (radius + 3.5 * Math.sin(altitude * Math.PI));

  const alpha = smoothstep(1.6, 2, t) * (1 - smoothstep(6.5, 6.9, t));
  const bob = 1.5 * Math.sin(t * TAU) + 3 * Math.sin(Math.PI * cross);
  const tilt = Math.sin(cross * TAU) * 2;
  moth(b, x + tilt, y + bob, alpha);

  for (let i = 0; i < 5; i++) {
    const age = (t * 1.6 + i * 0.2) % 1;
    plot(
      b.lit(),
      x + tilt + Math.sin(i * 4 + t) * age * 7,
      y + age * 10,
      COLORS.g,
      b.intensity * alpha * (1 - age),
    );
  }
}

export function drawTipNightbloom({ b, L, W, T }: TipFrame) {
  const angle = (b.time * TAU) / 8;
  const x = Math.round(L + W / 2);
  blossom(b, x, T, (b.time + 0.9) % 4);
  moth(
    b,
    x + Math.sin(angle) * Math.min(24, W / 3),
    T - 10 + 3 * Math.cos(2 * angle),
    1,
  );
}
