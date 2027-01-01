import { clamp } from "es-toolkit";
import type { Brush, TipFrame } from "./decor";
import { smoothstep, TAU, type Rgb } from "./math";
import { pixelGlint, plot, spritePose } from "./paint";
import type { AuraPlacement } from "./placement";

const EYE: Rgb = [176, 255, 97];

const COAT = {
  x: [14, 8, 28],
  v: [54, 31, 82],
  l: [132, 87, 190],
  p: [243, 145, 209],
  w: [218, 196, 255],
} satisfies Record<string, Rgb>;

function pose(rows: readonly string[]) {
  return spritePose(rows, COAT);
}

const face = pose([
  "l         l",
  "ll       ll",
  "lpl     lpl",
  "lvlllllllvl",
  "lvvvvxvxxvl",
  "lxxxxxxxxxl",
  "xxxxxxxxxxx",
  "xxxxxxxxxxx",
  "lxxxxpxxxxl",
  " lvxvvvxvl ",
  "   xxxxx   ",
]);

const profile = pose([
  " l      l  ",
  " ll    ll  ",
  " lpl  lpl  ",
  " lpllllvv  ",
  " lvvvxxxxl ",
  " vxxxxxxxx ",
  " vxxxxxxxx ",
  " xxxxxxxxxp",
  "  xxvvxxvv ",
  "   xxxxxx  ",
]);

const sitting = pose([
  "   vxxxx   ",
  "  lxxxxxx  ",
  " lvxxxlxxv ",
  "lvxxxvvxxx ",
  "vxxvxvvxxx ",
  "vxxvxvxvxv ",
  " xxvxvxvxv ",
  "  xwwxxww  ",
]);

const crouching = pose([
  "  llllllll   ",
  " lvxxxxxxxv  ",
  "lvxxxxxxxxxx ",
  "vxxxvvxxxxxv ",
  " xxllxxxxxlw ",
]);

const stride = pose([
  "   llllllll    ",
  "  lvxxxxxxxvl  ",
  " vxxxxxxxxxxxv ",
  " xxxxvvxxxxxxv ",
  " xxvx    xxxv  ",
  " xv xx  xv xx  ",
  "w    w  w   w  ",
]);

const passing = pose([
  "   llllllll    ",
  "  lvxxxxxxxvl  ",
  " vxxxxxxxxxxxv ",
  " xxxxvvxxxxxxv ",
  "  xxxv   xxxv  ",
  "   xxx  vxx    ",
  "    ww  ww     ",
]);

const curled = pose([
  "      llllll   ",
  "    llvxxxxxv  ",
  "   lvxxxxxxxxv ",
  "  vxxxxxxxxxxxl",
  "  vxxxxxxxxxxxl",
  " vxxxxxxxxxxvvl",
  "wlvvvvvvvvvvvl ",
  "  xxxxxxxxxxx  ",
]);

const stretching = pose([
  "  llll           ",
  " lvxxxv          ",
  " vxxxxxl         ",
  " xxxxvxxll       ",
  " xxvxvxxxxll     ",
  " xv xxvxxxxxv    ",
  " xv  xv  vxxxxvv ",
  "ww  ww    xxxxxww",
]);

const springing = pose([
  "       lll     ",
  "    lllxxxv    ",
  "  llxxxxxxxv   ",
  " vxxxxxxxvvxlw ",
  " vxxxxxvxxxx   ",
  "  xxxv   xlw   ",
  "  xxv          ",
  " xxv           ",
  "wl             ",
]);

const flying = pose([
  "     llllllll      ",
  "   lvxxxxxxxxv     ",
  "  vxxxxxxxxxxxxxxlw",
  "wlxxxvvvvxxxxv     ",
  "  wlxx    xxxxxlw  ",
]);

const landing = pose([
  "   lllll       ",
  " llxxxxxll     ",
  " vxxxxxxxxl    ",
  " vxxxvxxxxxx   ",
  "  xxl  vxxxx   ",
  "  xw    vxxxv  ",
  "         xxvx  ",
  "         lw lw ",
]);

function eyes(
  b: Brush,
  x: number,
  y: number,
  side: boolean,
  alpha: number,
  leftward = false,
) {
  const ctx = b.lit();
  const left = side && !leftward ? x + 1 : x - 3;
  plot(ctx, left, y, EYE, alpha);
  plot(ctx, left + 1, y, EYE, alpha);
  plot(ctx, left, y + 1, EYE, alpha);

  if (!side) {
    plot(ctx, x + 2, y, EYE, alpha);
    plot(ctx, x + 3, y, EYE, alpha);
    plot(ctx, x + 3, y + 1, EYE, alpha);
  }
}

export function drawTipCat({ b, L, W, T }: TipFrame) {
  const t = b.time % 8;
  const cx = Math.round(L + W / 2);
  const bottom = Math.round(T);
  const ctx = b.dim();
  ctx.save();
  ctx.globalAlpha = b.intensity;
  face(ctx, cx, bottom);
  ctx.restore();

  if (t < 2 || t > 2.2) eyes(b, cx, bottom - 5, false, b.intensity);
}

function tail(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  stretch: number,
) {
  const flick = Math.sin((time * TAU) / 1.6);

  for (let i = 0; i < 9; i++) {
    const bend = Math.sin(i * 0.38) * (1 - stretch);
    const tx = x - Math.round(i * stretch + bend * 3 + (flick * i) / 5);
    const ty = y - Math.round(i * (1 - stretch) + stretch * Math.sin(i * 0.6));
    ctx.fillStyle = i === 8 ? "#dbc4ff" : "#8457be";
    ctx.fillRect(tx - 1, ty, 2, 2);
    ctx.fillStyle = "#1c102a";
    ctx.fillRect(tx, ty + 1, 2, 1);
  }
}

function catAction(t: number) {
  if (t < 1.6) return "sit";

  if (t < 2) return "watch";

  if (t <= 2.4) return "crouch";

  if (t < 3.3) return "leap";

  if (t < 3.6) return "crouch";

  if (t < 4) return "sit";

  if (t < 5.5) return "walk";

  if (t < 7) return "sleep";

  if (t < 7.6) return "stretch";

  return "sit";
}

function eyesOpen(action: ReturnType<typeof catAction>, t: number) {
  if (action === "sleep") return false;

  if (action === "stretch") return t >= 7.3;

  return t < 1.2 || t >= 1.4;
}

export function drawShadowCat(b: Brush, { feetX, feetY }: AuraPlacement) {
  const t = b.time % 8;

  const flight = clamp((t - 2.4) / 0.9, 0, 1);
  const height = 4 * flight * (1 - flight);
  const ground = Math.round(feetY + 6);
  const walk = clamp((t - 4.1) / 1.3, 0, 1);
  const x = Math.round(feetX - 7 + 14 * (flight - walk));
  const y = ground - Math.round(10 * height);
  const action = catAction(t);
  const walking = action === "walk";
  const sleeping = action === "sleep";
  const side = action !== "sit" && !sleeping;
  const airborne = action === "leap";
  const ctx = b.dim("transformed");
  ctx.save();
  ctx.globalAlpha = b.intensity * 0.55;
  ctx.fillStyle = "#10091c";
  ctx.fillRect(x - 6, ground - 1, 12, 2);
  ctx.globalAlpha = b.intensity;
  ctx.translate(x, y);

  if (walking) ctx.scale(-1, 1);
  let head = 0;
  let chin = -6;

  if (sleeping) {
    const inhale = Math.sin(((t - 5.5) * TAU) / 1.5) > 0 ? 1 : 0;
    curled(ctx, 0, -inhale);
    head = -3;
    chin = -1 - inhale;
  } else if (walking) {
    const step = Math.floor(walk * 8) % 2;
    tail(ctx, -5, -4, t, 0.2);
    const gait = step ? passing : stride;
    gait(ctx, 0, 0);
    head = 4;
    chin = -4 - step;
  } else if (action === "stretch") {
    tail(ctx, -5, -6, t, 0);
    stretching(ctx, 0, 0);
    head = 5;
    chin = -2;
  } else {
    tail(ctx, -4, airborne ? -4 : -3, t, height);

    if (airborne) {
      head = 5;

      if (flight < 0.3) {
        springing(ctx, 0, 0);
        chin = -5;
      } else if (flight < 0.7) {
        flying(ctx, 0, 0);
        chin = -3;
      } else {
        landing(ctx, 0, 0);
        chin = -3;
      }
    } else if (action === "crouch") {
      crouching(ctx, 0, 0);
      head = 3;
      chin = -2;
    } else {
      sitting(ctx, 0, 0);

      if (side) head = 2;
    }
  }

  if (side) profile(ctx, head, chin);
  else face(ctx, head, chin);

  if (sleeping) {
    ctx.fillStyle = "#8457be";
    ctx.fillRect(head - 3, chin - 4, 2, 1);
    ctx.fillRect(head + 2, chin - 4, 2, 1);
    ctx.fillStyle = "#dbc4ff";
    ctx.fillRect(head - 2, -1, 3, 1);
    ctx.fillStyle = "#543579";
    ctx.fillRect(head + 1, -1, 7, 1);
  }

  ctx.restore();

  if (eyesOpen(action, t))
    eyes(
      b,
      x + (walking ? -head : head),
      y + chin - 5,
      side,
      b.intensity,
      walking,
    );

  drawWisp(b, t, feetX, ground);
}

function drawWisp(b: Brush, t: number, feetX: number, ground: number) {
  const [light, mid] = b.tones;
  const chase = smoothstep(1.3, 3, t);

  const spark =
    b.intensity * smoothstep(1.1, 1.6, t) * (1 - smoothstep(2.9, 3.1, t));

  pixelGlint(
    b.lit(),
    feetX + 3 + 9 * chase,
    ground - 14 + Math.sin(t * 5) * 2,
    2,
    light,
    mid,
    spark,
  );

  for (let i = 0; i < 5; i++) {
    const age = (t - 3 - i * 0.05) / 0.7;

    if (age < 0 || age > 1) continue;
    plot(
      b.lit(),
      feetX + 12 + (i - 2) * age * 3,
      ground - 13 - age * (6 + i),
      i % 2 ? light : mid,
      b.intensity * (1 - age),
    );
  }
}
