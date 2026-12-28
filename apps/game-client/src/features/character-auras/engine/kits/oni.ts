import type { Brush, TipFrame } from "../decor";
import { smoothstep, TAU, type Rgb } from "../math";
import {
  drawDot,
  pixelArc,
  pixelGlint,
  pixelLine,
  plot,
  spritePose,
} from "../paint";
import { restingPose, type TrailingSprings } from "../physics";
import type { AuraPlacement } from "../placement";
import type { AuraKit } from "./kit";

const FIRE: Rgb = [255, 54, 13];

const GOLD: Rgb = [255, 172, 44];

const LIGHT: Rgb = [255, 248, 183];

const METAL = {
  x: [22, 12, 31],
  a: [46, 37, 58],
  s: [92, 82, 97],
  h: [158, 133, 129],
  r: [175, 35, 29],
  f: FIRE,
  c: [161, 75, 36],
  g: GOLD,
  w: LIGHT,
} satisfies Record<string, Rgb>;

const SIDES = [-1, 1] as const;

const RELEASE = 0.75;

function mirror(row: string) {
  return row + row.slice(0, -1).split("").reverse().join("");
}

const mask = spritePose(
  [
    "x            ",
    "xwx          ",
    " xwx        x",
    " xwgx     xxg",
    "  xwgx xxxssg",
    "  xwggxsaaagw",
    "   xggcsaaxrg",
    " xxaxcxaaarxf",
    " xsgxsxaaxaxx",
    "  xwghssasxsa",
    " xaxcgghasxax",
    " xsrxxxgaxaxa",
    "  xaxrfwwxash",
    " xhgaxxxxsaag",
    " xsaasagaxxxr",
    "  xasxwxxxxxx",
    "   xaxwgxfrff",
    "    xxwgxwxwx",
    "      xwcxxxx",
    "      xagxsas",
    "       xxaggc",
    "         xxxx",
  ].map(mirror),
  METAL,
);

const openPalm = spritePose(
  [
    "        x          ",
    "    x  xwx  x      ",
    "   xwx xwx xwx     ",
    "   xgx xgx xgx     ",
    "x  xsx xsx xax     ",
    "xwx xaxxhx xhx     ",
    "xgx xhxxax xsx     ",
    "xsx xsxxax xax     ",
    " xhx xaxgxxgax   x ",
    " xax xgcsssax  xwx ",
    "  xgxsaaaxaxx xwgx ",
    "  xsaaaxrfraxxgsx  ",
    "  xhaaxfgwgaasasx  ",
    "   xsaxrggraashx   ",
    "   xasaafaasahx    ",
    "    xsaaaxashx     ",
    "    xgasaaagx      ",
    "     xxhsgxx       ",
    "       xxx         ",
  ],
  METAL,
);

const seal = spritePose(
  [
    "            x    ",
    "         x xwx   ",
    "        xwx xgx  ",
    "        xgx xsx  ",
    "        xsx xhx  ",
    "        xhxxasx  ",
    "        xsxxagx  ",
    "        xgxxasx  ",
    "    xxxxxsxxasx  ",
    "  xxhxxhxsxxagx  ",
    "  xsgxxgsxrfggx  ",
    "  xasxxssxgwfx   ",
    "  xgaxxaaaswgx   ",
    "   xsaxgxfggx    ",
    "   xassaafsx     ",
    "    xgasagx      ",
    "     xxxxx       ",
  ],
  METAL,
);

const plate = spritePose(
  [
    "x               x",
    "xgxxx       xxxgx",
    " xsggxxxxxxxggsx ",
    " xhasgggwgggsasx ",
    " xssaaaxgxaaasax ",
    "  xaaxaacaaaxax  ",
    "   xxxsafasxxx   ",
    "      xxxxx      ",
  ],
  METAL,
);

function drawMask(b: Brush, x: number, y: number, heat: number) {
  const dim = b.dim();
  const lit = b.lit();
  const alpha = b.intensity;
  dim.save();
  dim.globalAlpha = alpha;
  mask(dim, x, y + 10);
  dim.restore();

  for (const side of SIDES) {
    const eye = x + side * 4;
    drawDot(lit, eye, y, 9 + heat * 4, FIRE, alpha * (0.33 + heat * 0.23));
    pixelLine(
      lit,
      eye,
      y,
      eye + side * (2 + 7 * heat),
      y - heat,
      GOLD,
      alpha,
      0,
    );
    const sway = Math.sin(b.time * 4 + side) * 2;
    const bead = x + side * 13 + sway;
    pixelLine(lit, x + side * 10, y + 2, bead, y + 7, GOLD, alpha, alpha * 0.6);
    pixelGlint(lit, bead, y + 7, 1, GOLD, FIRE, alpha);
    pixelLine(lit, bead, y + 8, bead + sway, y + 13, FIRE, alpha, 0);
  }

  pixelGlint(lit, x, y - 6, 3 * heat, LIGHT, GOLD, alpha * heat);
}

const fist = spritePose(
  [
    "      xxxx         ",
    "  xxxxgwwgxxxxx    ",
    " xgwwgxhhsxgwwgxxx ",
    " xhhsxsaasxhhxgwgx ",
    " xsasxsggsxssxsssx ",
    " xsggxaxxaagaxagsx ",
    " xaxaxxxgxxxxaxaxx ",
    " xgxxafggfrxxgggxx ",
    " xaxxagwwgaxawggsx ",
    " xsxxxffgxxsghsax  ",
    "  xagcaaaxssasax   ",
    "  xsgxxaggggsxx    ",
    "   xxsgggaaxx      ",
    "     xxxxx         ",
  ],
  METAL,
);

const shoulder = spritePose(
  [
    "               x    ",
    "        xxxx  xwx   ",
    "     xxxgwwgxxwgx   ",
    "   xxgwhhsgggggsx   ",
    " xxgghssaxxxxxaxx   ",
    "xgghsaxxxgfrfxxax   ",
    "xhsaxxshaggggsagxx  ",
    "xsxxaaasshhsaaaxgx  ",
    " xxaxxxaaaaaxxxasxx ",
    " xaxhssxxxxxshhsagx ",
    " xsggaaaaaaaaaggxxx ",
    "  xxggggggggggxxrfx ",
    "   xxxxxxxxxxxrrxxx ",
    "    xfrrfrfrffxx    ",
    "     xxxxxxxxx      ",
  ],
  METAL,
);

const cuirass = spritePose(
  [
    "   xxxxxxxxxxx",
    "  xssahaargggc",
    "  xassaaagaxxx",
    " xgxaaaxaagaca",
    " xsgxxxaaaxgag",
    "  xsgggxxxxgag",
    " xahssaggggxxx",
    "  xassaaaaxgwg",
    "  xxaxxxxxxxgx",
    " xrasgggggggxx",
    " xrfxaaaaaaaxs",
    " xfrxrxxxxxxas",
    " xrfxrfgggggxx",
    " xrrxffaaaasxx",
    " xrxrfrrxxxgxc",
    " x xrrxfrffxxg",
    "   xrxrfrffrxx",
    "  xrrxrrfrxrrg",
    "  xrxxrrrxrrfr",
    "    xxrfxrfrrf",
    "    xrx xrfrfr",
    "    xx  xrxxrr",
    "        xx xr ",
  ].map(mirror),
  METAL,
);

function drawShoulder(
  b: Brush,
  x: number,
  y: number,
  side: number,
  tilt: number,
) {
  const ctx = b.dim();
  ctx.save();
  ctx.globalAlpha = b.intensity;
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(side, 1);
  ctx.imageSmoothingEnabled = false;
  shoulder(ctx, 0, 9);
  ctx.restore();
}

function rosary(
  b: Brush,
  x: number,
  y: number,
  dx: number,
  dy: number,
  drop: number,
  heat: number,
) {
  const ctx = b.dim();
  const lit = b.lit();
  ctx.save();
  ctx.globalAlpha = b.intensity;
  ctx.strokeStyle = "#621127";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + dx / 2, y + dy / 2 + drop * 2, x + dx, y + dy);
  ctx.stroke();
  ctx.strokeStyle = "#f4451e";
  ctx.lineWidth = 2;
  ctx.stroke();

  for (let i = 1; i < 7; i++) {
    const t = i / 7;
    const px = Math.round(x + dx * t);
    const py = Math.round(y + dy * t + 4 * t * (1 - t) * drop);
    ctx.fillStyle = "#210f23";
    ctx.fillRect(px - 3, py - 2, 7, 5);
    ctx.fillRect(px - 2, py - 3, 5, 7);
    ctx.fillStyle = i % 3 ? "#8b1a26" : "#a64216";
    ctx.fillRect(px - 2, py - 2, 5, 4);
    ctx.fillStyle = i % 3 ? "#ff3a18" : "#ffb329";
    ctx.fillRect(px - 1, py - 2, 3, 3);
    ctx.fillStyle = "#ffe19c";
    ctx.fillRect(px - 1, py - 2, 2, 1);
    drawDot(lit, px, py, 9, FIRE, b.intensity * (0.2 + heat * 0.65));
  }

  ctx.restore();
}

function drawHand(
  b: Brush,
  x: number,
  y: number,
  side: number,
  tilt: number,
  palm: typeof openPalm,
  heat: number,
  scale: number,
) {
  const dim = b.dim();
  const lit = b.lit();
  const a = b.intensity;
  const glow = 0.45 + heat * 0.31;
  dim.save();
  dim.translate(x, y);
  dim.rotate(tilt);
  dim.scale(-side * scale, scale);
  dim.imageSmoothingEnabled = false;
  dim.globalAlpha = a;

  for (let i = 2; i >= 0; i--) {
    const offset = Math.round((palm === seal ? 2.5 : 1) * i);
    plate(dim, -offset, 9 + i * 5);
  }

  palm(dim, 0, 3);
  dim.restore();
  const fireX = x + Math.sin(tilt) * 3;
  drawDot(lit, fireX, y - 3, 12 + heat * 6, FIRE, glow * a);

  for (let i = 0; i < 3; i++) {
    const depth = (7 + 5 * i) * scale;

    const px =
      x - Math.sin(tilt) * depth + side * i * (palm === seal ? 2 : 1) * scale;

    const py = y + Math.cos(tilt) * depth;
    const charge = glow * (0.7 + 0.3 * Math.sin(b.time * 7 + i));
    pixelLine(lit, px - 3, py - 1, px, py, FIRE, 0, charge * a);
    pixelLine(lit, px, py, px + 3, py - 1, GOLD, charge * a, 0);
  }

  for (let i = 0; i < 3; i++) {
    const u = (b.time * 0.87 + i * 0.38 + side * 0.12 + 1) % 1;
    const px = x + side * (6 + 4 * Math.sin(i * 7 + u * 4));
    const py = y + 10 - u * (26 + heat * 6);
    pixelLine(
      lit,
      px,
      py,
      px + side,
      py - 3,
      i % 2 ? GOLD : FIRE,
      (1 - u) * a,
      0,
    );
  }
}

function pulse(b: Brush, x: number, y: number, front: boolean, t: number) {
  if (t <= 0 || t >= 1) return;
  const lit = b.lit();
  const a = b.intensity * (1 - t * t);
  const reach = 39 * (1 - (1 - t) ** 3);
  pixelArc(lit, x, y, reach, reach * 0.32, GOLD, a, front);
  pixelArc(lit, x, y, reach * 0.8, reach * 0.25, FIRE, a * 0.8, front);

  for (let i = 0; i < 10; i++) {
    const angle = ((i + 0.5) * Math.PI) / 10;
    const dx = Math.cos(angle) * reach;
    const dy = Math.sin(angle) * reach * (front ? 0.32 : -0.32);
    const lift = ((i % 3) + 1) * 4 * Math.sin(t * Math.PI);
    pixelLine(lit, x + dx, y + dy, x + dx * 1.08, y + dy - lift, FIRE, 0, a);
    plot(lit, x + dx * 1.08, y + dy - lift, LIGHT, a);
  }
}

function gauntlet(
  b: Brush,
  place: AuraPlacement,
  front: boolean,
  burst: number,
  offsets: TrailingSprings["offsets"] | undefined,
  side: number,
  headX: number,
  headY: number,
  rise: number,
  heat: number,
) {
  const pose = offsets?.[side + 1] ?? restingPose(place.facing);
  const beads = offsets?.[side < 0 ? 3 : 4] ?? pose;
  const phase = (b.time * TAU) / 5 + side * (Math.PI / 2);
  const step = Math.sin(phase * 5) * pose.stride;
  const sway = Math.sin(phase * 3);
  const wind = smoothstep(0, 0.12, burst) * (1 - smoothstep(0.13, 0.34, burst));
  const start = side < 0 ? 0.1 : 0.25;

  const strike =
    smoothstep(start, start + 0.07, burst) *
    (1 - smoothstep(start + 0.085, start + 0.21, burst));

  const fold =
    smoothstep(0.4, 0.56, burst) * (1 - smoothstep(0.67, RELEASE, burst));

  const slam =
    smoothstep(0.67, RELEASE, burst) * (1 - smoothstep(0.8, 1, burst));

  const ready = 1 - fold - slam;
  const reach = pose.side * side;
  const guard = 27 + sway * 4 + wind * 8 + step * 4 + strike * 4;
  const guardWidth = guard - Math.max(0, reach) * 7;
  const trail = pose.side * 20 + pose.lagX * 5 + pose.turn * 6;
  const shift = trail * (1 - rise) * (1 - 0.9 * Math.max(0, -reach));

  const dx =
    (shift + side * guardWidth) * ready + side * (7 * fold + 23 * slam);

  const dy =
    (-26 -
      sway * 5 +
      reach * 5 +
      pose.back * 5 +
      pose.lagY * 6 -
      13 * wind +
      13 * strike -
      step * 5) *
      ready -
    8 * fold -
    4 * slam;

  const x = Math.round(place.feetX + dx);
  const y = Math.round(place.feetY + dy);

  const tilt =
    side * (0.26 + 0.17 * sway - wind * 0.65) +
    pose.side * 0.33 +
    pose.turn * 0.48;

  const shoulderX = Math.round(headX + side * (16 - 4 * pose.profile));

  const shoulderY = Math.round(
    headY + 10 + step * 2 + side * pose.turn * 5 + 6 * strike,
  );

  if (!front) {
    const drop =
      14 + beads.lagY * 5 + 4 * Math.sin(phase * 2 + beads.turn) - 12 * strike;

    rosary(b, shoulderX, shoulderY, x - shoulderX, y - shoulderY, drop, heat);
    drawShoulder(b, shoulderX, shoulderY, side, tilt * 0.65);
  }

  const near = (dy > -11 && fold > 0.5) || (Math.abs(dx) > 22 && dy > -32);

  if (front !== near) return;

  const punching = strike > 0.1 || slam > 0.14 || (reach > 0.5 && fold < 0.5);
  const angle = tilt * ready + side * slam * 2.85;
  const scale = 1 + 0.14 * ready + strike * 0.36 + slam * 0.18;

  drawHand(
    b,
    x,
    y,
    side,
    angle,
    fold > 0.46 ? seal : punching ? fist : openPalm,
    heat,
    scale,
  );

  strikeSparks(b, x, y, side, Math.max(strike, slam));
}

function strikeSparks(
  b: Brush,
  x: number,
  y: number,
  side: number,
  force: number,
) {
  if (force <= 0) return;

  for (let i = -2; i <= 2; i++) {
    const end = x + i * 5;
    pixelLine(
      b.lit(),
      end + side * (i * 2 - 2),
      y - 26 * force,
      end,
      y - 6,
      i % 2 ? GOLD : FIRE,
      0,
      force * b.intensity,
    );
    pixelGlint(
      b.lit(),
      end,
      y + 4,
      2 * force,
      LIGHT,
      GOLD,
      force ** 3 * b.intensity,
    );
  }
}

export const oni: AuraKit = {
  burst: { length: 4, release: RELEASE },
  springStiffness: [21, 44, 14, 8, 6],
  pieces(b, place, front, burst, offsets) {
    const head = offsets?.[1] ?? restingPose(place.facing);
    const x = place.feetX;
    const y = place.feetY;

    const heat =
      smoothstep(0.06, 0.48, burst) * (1 - smoothstep(RELEASE, 0.96, burst));

    const rise = smoothstep(0, 0.22, burst) * (1 - smoothstep(0.8, 1, burst));

    const dip =
      smoothstep(0.66, RELEASE, burst) * (1 - smoothstep(RELEASE, 0.97, burst));

    const maskX = Math.round(
      x +
        (head.side * 21 + head.lagX * 7 + head.turn * 4) * (1 - rise * 0.88) +
        2 * Math.sin(b.time * 2),
    );

    const lift = place.y + place.silhouette.bounds.y - 17;

    const maskY = Math.round(
      lift +
        (head.profile * 9 + head.back * 4 + head.lagY * 4) * (1 - rise) -
        rise * 5 +
        dip * 10 +
        2 * Math.sin(b.time * 3),
    );

    pulse(b, x, y - 1, front, (burst - RELEASE) / 0.24);

    if (!front) {
      drawDot(
        b.lit(),
        maskX,
        maskY + 10,
        45,
        FIRE,
        (0.12 + 0.15 * heat) * b.intensity,
      );
      const ctx = b.dim();
      ctx.save();
      ctx.globalAlpha = b.intensity * 0.86;
      cuirass(ctx, maskX, maskY + 31);
      ctx.restore();
      rosary(b, maskX - 19, maskY + 7, 38, 0, 10 + head.stride * 3, heat);
    }

    for (const side of SIDES)
      gauntlet(b, place, front, burst, offsets, side, maskX, maskY, rise, heat);

    if (!front) drawMask(b, maskX, maskY, heat);
    else if (heat > 0) {
      const sealY = y - 15;

      const focus =
        smoothstep(0.45, 0.65, burst) * (1 - smoothstep(0.68, RELEASE, burst));

      drawDot(b.lit(), x, sealY, 20, FIRE, focus * 0.8 * b.intensity);
      pixelGlint(
        b.lit(),
        x,
        sealY,
        2 + 6 * focus,
        LIGHT,
        GOLD,
        focus * b.intensity,
      );
    }
  },
};

export function drawTipOni({ b, L, T, W, a }: TipFrame) {
  const beat = (b.time / 3) % 1;
  const heat = Math.sin(beat * Math.PI) ** 6;
  const x = Math.round(L + W / 2);
  drawMask(b, x, Math.round(T - 11 - heat * 2), heat);

  for (const side of SIDES) {
    const px = x + side * (W / 2 + 3);
    const py = T - 4 + Math.sin(b.time * 4 + side) * 2;
    rosary(b, px, py, x + side * 11 - px, T - 9 - py, 5 - heat * 7, heat);
    const runner = px + (x - px) * smoothstep(0, 0.55, beat);
    pixelGlint(
      b.lit(),
      runner,
      T - 5,
      2,
      LIGHT,
      GOLD,
      a * (1 - heat) * (1 - beat),
    );
    pixelGlint(b.lit(), px, py, 1 + heat * 2, LIGHT, FIRE, a);
  }
}
