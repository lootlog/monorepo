import type { Brush } from "../decor";
import { smoothstep, TAU, type Rgb } from "../math";
import { drawDot, spritePose } from "../paint";

export const BLUE: Rgb = [44, 104, 255];

export const ICE: Rgb = [87, 220, 255];

export const WHITE: Rgb = [238, 255, 255];

export const WOLF_STRIDE = 39;

const SCALE_X = 1.18;

const SCALE_Y = 1.25;

const FUR = {
  x: [6, 14, 53],
  n: [17, 39, 114],
  c: [31, 74, 199],
  b: BLUE,
  i: ICE,
  w: WHITE,
} satisfies Record<string, Rgb>;

const torso = spritePose(
  [
    "           ii    ix ",
    "         iicbiibbix ",
    "   iiiiiiiicccbiwwix",
    "  iwbbicccbbbcniiwix",
    " ibcccbbiibicxnbiwix",
    "ibcnnnciwibcnxnciwwx",
    "icnnniwinccnnncbiwix",
    "xnnbinnnnnnnccniwix ",
    "xcnnnccbbiccnniwix  ",
    " xnccixxx xbiiwix   ",
    "  xxx      xxxxx    ",
  ],
  FUR,
);

const profile = spritePose(
  [
    "   ix   ix       ",
    "   iix  ibx      ",
    "   ibix ibix     ",
    "   icnxiibiix    ",
    " iiicncbcccbix   ",
    "  icccbbiincix   ",
    "iibncnccxwwxbixxx",
    " ibnnnbicxxxiwixx",
    "  xnbbiwwiiwwwwx ",
    " icbiiwwwxxxxxx  ",
    "xbiwinwwiwwwix   ",
    " iinbiiwixxxx    ",
    " xciwixxx        ",
    "  iix            ",
  ],
  FUR,
);

const frontHead = spritePose(
  [
    "  i           i  ",
    "  ib         bi  ",
    "  iwi       iwi  ",
    "  ibni  i  inbi  ",
    "  icxnicicinxci  ",
    " ibcccbbibbcccbi ",
    "iccnnncibicnnncci",
    " xbiwwxcncxwwibx ",
    "ibncxiwxbxwixcnbi",
    " xiwwixbibxiwwix ",
    "icwiwwiwiwiwwiwci",
    " xwiibwxxxwbiiwx ",
    "  ix xwixiwx xi  ",
    "      xwwwx      ",
    "       xxx       ",
  ],
  FUR,
);

const threeQuarterHead = spritePose(
  [
    "   i        i    ",
    "   ib      bi    ",
    "   iwi    icix   ",
    "   ibnix iibix   ",
    " iiicxniiccbix   ",
    "  icccbcibbiix   ",
    "iibnnnccncicxix  ",
    " ibnbxwwxncbwwx  ",
    "  xnbciwwxnbxix  ",
    " ibciwwiixbiiiix ",
    "ibbiwwwwiwwixxx  ",
    " xinibwiwwwwxx   ",
    "  ixiwiixwixix   ",
    "   iiixxiwwwx    ",
    "    xx  xxxx     ",
  ],
  FUR,
);

const backHead = spritePose(
  [
    "  i           i  ",
    "  ib         bi  ",
    "  ibi       ibi  ",
    "  ibci  i  icbi  ",
    "  icciibibiicci  ",
    " iibccbibibccbii ",
    "ibccnccbibccnccbi",
    " xibncbbwbbcnbix ",
    "ibccnncbwicnnccbi",
    " xibcnnbibnncbix ",
    "ibcnicnwiincincbi",
    " xicniibibcincix ",
    "  xibcnbwinccix  ",
    "   xiicibcciix   ",
    "     xibbbix     ",
  ],
  FUR,
);

export interface WolfPose {
  gaze: number;
  spine: number;
  hips: number;
  tail: number;
  tip: number;
  run: number;
  stride: number;
  crouch: number;
  glide: number;
  pitch: number;
  brake: number;
  plant: number;
  kick: number;
  look: number;
}

function brushTail(
  ctx: CanvasRenderingContext2D,
  pose: WolfPose,
  time: number,
  x: number,
  y: number,
) {
  const { hips, tail, tip, run, stride, glide, brake } = pose;
  const speed = Math.max(run, glide);
  const wave = time * 4.5;
  const curl = 0.65 * Math.sin(wave) + 0.34 * Math.sin(stride) * run;
  const end = tip + curl * (1 - speed * 0.68);
  const reach = 7 + 2 * speed;

  const lift =
    7 +
    4 * Math.sin(wave - 1.6) +
    5 * brake +
    2.3 * run * Math.sin(stride - 1.6);

  const sx = x + 5 * Math.sin(hips);
  const sy = y - 2 * Math.cos(hips) + 4 - 3 * speed;
  const mx = sx + 4 * Math.sin(tail) + Math.cos(tail) * 3 * Math.sin(wave);
  const my = sy - 3 * Math.cos(tail) + 3 - lift * 0.48;

  const raised = my - 5 * Math.cos(end) - lift;
  const fold = Math.max(0, -16 - raised);
  const ey = raised + fold;

  const ex =
    mx +
    Math.sin(end) * (reach + fold) +
    Math.cos(end) * 7 * Math.sin(wave - 2);

  for (let layer = 0; layer < 2; layer++) {
    for (let i = 0; i < 20; i++) {
      const t = i / 19;
      const u = 1 - t;

      const px = Math.round(
        x * u ** 3 + 3 * t * u * (sx * u + mx * t) + ex * t ** 3,
      );

      const py = Math.round(
        y * u ** 3 + 3 * t * u * (sy * u + my * t) + ey * t ** 3,
      );

      const r = Math.round(1.7 * u + 2.7 * Math.sin(Math.PI * t));

      if (!layer) {
        ctx.fillStyle = "#07103c";
        ctx.fillRect(px - r - 1, py - r, r * 2 + 3, r * 2 + 1);
        ctx.fillRect(px - r, py - r - 1, r * 2 + 1, r * 2 + 3);
        continue;
      }

      ctx.fillStyle = i > 13 ? "#47b9fd" : "#1c40b7";
      ctx.fillRect(px - r, py - r, r * 2 + 1, r * 2 + 1);
      ctx.fillStyle = i > 12 ? "#acffff" : "#2574fc";
      ctx.fillRect(px - r, py - r, r * 2 + 1, Math.max(1, r + 1));
      ctx.fillStyle = i > 13 ? "#faffff" : "#80eeff";
      ctx.fillRect(px - r, py - r, r * 2 + 1, i % 4 === 0 ? 2 : 1);
    }
  }
}

function leg(
  ctx: CanvasRenderingContext2D,
  pose: WolfPose,
  front: boolean,
  far: boolean,
  height: number,
  tilt: number,
) {
  const { spine, hips, stride, run, glide, crouch, plant, kick } = pose;
  const angle = front ? spine : hips;
  const cardinal = front ? 1 : -1;
  const fx = -Math.sin(angle);
  const fy = Math.cos(angle);
  const side = (far ? -1 : 1) * (fx < 0 ? -1 : 1);
  const pad = side * (3.4 + 0.6 * crouch + plant);
  const shoulder = fx * cardinal * 6 - fy * pad;
  const depth = (fy * cardinal * 6 + fx * pad) * 0.55;
  const rootX = shoulder * Math.cos(tilt) - depth * Math.sin(tilt);
  const rootY = shoulder * Math.sin(tilt) + depth * Math.cos(tilt);

  const gallop = smoothstep(0.35, 0.94, run);

  const phase =
    stride / TAU - (front ? 0.25 : 0.75) - side * (0.25 - 0.19 * gallop);

  const cycle = phase - Math.round(phase);
  const contact = 0.25 - 0.115 * gallop;
  const swing = Math.max(0, (Math.abs(cycle) - contact) / (0.5 - contact));

  const reach =
    swing > 0
      ? Math.sign(cycle) *
        (contact * (1 - swing) + Math.sin(Math.PI * swing) / TAU)
      : cycle;

  const gait = smoothstep(0, 0.58, run) * (1 - Math.max(plant, kick, glide));
  const recovery = Math.sin((swing * Math.PI) / 2) * gait;
  const lift = recovery * (front ? 5 : 4) + glide * 5 + (front ? 4 * kick : 0);

  const step = front
    ? 1.5 + 6 * glide + 4 * plant + 3 * kick
    : -1 - 7 * glide + 3 * plant - 6 * kick;

  const travel = WOLF_STRIDE * reach * gait;
  const spread = step + cardinal * crouch;
  const px = Math.round(shoulder + fx * (spread - travel / SCALE_X));

  const py = Math.round(
    height + depth + fy * (spread * 0.55 - travel / SCALE_Y) - lift,
  );

  const bend = front ? -1.4 - recovery : 2.9 + crouch - 2 * kick;
  const kneeX = rootX + (px - rootX) * 0.42 + fx * bend;
  const kneeY = rootY + (py - rootY) * 0.49 + fy * bend * 0.45;

  if (lift < 0.5) {
    ctx.fillStyle = "#030a23dc";
    ctx.fillRect(px - 3, py, 6, 1.5);
  }

  ctx.lineWidth = 3.3;
  ctx.strokeStyle = "#081443";
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(rootX, rootY);
  ctx.lineTo(kneeX, kneeY);

  if (!front) ctx.lineTo(px - (2.4 - kick) * fx, py - 2.8);
  ctx.lineTo(px, py - 1);
  ctx.stroke();
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = far ? "#172b88" : "#3264e7";
  ctx.stroke();
  ctx.fillStyle = far ? "#58b4f1" : "#bafaff";
  ctx.fillRect(px - 1, py - 1, 3, 1);
  ctx.fillRect(px, py - 2, 1, 1);
}

function head(ctx: CanvasRenderingContext2D, pose: WolfPose, time: number) {
  const { spine, gaze, crouch, glide, pitch, run, stride, look } = pose;
  const dx = -Math.sin(gaze);
  const dy = Math.cos(gaze);
  const profileWeight = Math.abs(dx);
  const side = dx < 0 ? -1 : 1;

  const chin =
    1 +
    2 * crouch +
    3 * glide +
    Math.sin(stride + 1) * run +
    Math.sin(time * 3) * (1 - run) +
    look * 2;

  const x = -6 * Math.sin(spine) + dx * 4;
  const y = 3 * Math.cos(spine) + 1.5 * dy + chin - 2;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(side, 1);
  ctx.rotate((look - pitch * side * 0.8) * profileWeight);
  ctx.fillStyle = "#102567";
  ctx.beginPath();
  ctx.ellipse(-1, -5, 6, 6, 0, 0, TAU);
  ctx.fill();

  if (dy < -0.75) backHead(ctx, 0, 0);
  else if (profileWeight < 0.24) frontHead(ctx, 0, 0);
  else if (dy > 0.38) threeQuarterHead(ctx, 0, 0);
  else profile(ctx, 0, 0);
  ctx.restore();
}

export function drawWolf(b: Brush, x: number, y: number, pose: WolfPose) {
  const ctx = b.dim();

  const { spine, hips, brake, run, stride, crouch, glide, pitch, plant, kick } =
    pose;

  const gait = run * (1 - Math.max(plant, kick));
  const advance = Math.cos(stride);

  const height = Math.round(
    11 +
      gait * (1.35 * Math.cos(2 * stride) + advance - 0.5) -
      Math.max(crouch * 3, plant * 3) +
      1.5 * kick +
      0.58 * Math.sin(b.time * 4) * (1 - run),
  );

  const lateral = -Math.sin(spine);
  const depth = Math.cos(spine);
  const side = lateral < 0 ? -1 : 1;
  const hipX = 7 * Math.sin(hips);
  const hipY = -4 * Math.cos(hips) - 1.5 * gait * advance;

  const tilt =
    pitch +
    lateral *
      (0.13 * gait * Math.sin(stride) -
        0.1 * brake +
        0.22 * plant -
        0.16 * kick);

  const drawLegs = (far: boolean) => {
    const groundedTilt = tilt * (1 - glide);
    ctx.rotate(-groundedTilt);
    leg(ctx, pose, depth < 0, far, height, groundedTilt);
    leg(ctx, pose, depth >= 0, far, height, groundedTilt);
    ctx.rotate(groundedTilt);
  };

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = b.intensity;
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(SCALE_X, SCALE_Y);
  ctx.translate(0, -height);
  ctx.rotate(tilt);

  if (depth > -0.5) brushTail(ctx, pose, b.time, hipX, hipY);

  if (depth < 0) head(ctx, pose, b.time);
  drawLegs(true);
  ctx.save();
  ctx.scale(
    side *
      (0.66 +
        0.34 * Math.abs(lateral) +
        0.1 * gait * advance +
        0.17 * glide +
        0.1 * kick),
    1 + 0.29 * Math.abs(depth) - 0.07 * gait * advance,
  );
  ctx.transform(1, 0.38 * depth, 0, 1, 0, 0);
  torso(ctx, 0, 5);
  ctx.restore();

  drawLegs(false);

  if (depth >= 0) head(ctx, pose, b.time);

  if (depth <= -0.5) brushTail(ctx, pose, b.time, hipX, hipY);
  ctx.restore();
  drawDot(b.lit(), x, y - height, 24, BLUE, 0.18 * b.intensity);
}

export function wolfEcho(
  b: Brush,
  x: number,
  y: number,
  direction: number,
  pitch: number,
  alpha: number,
) {
  const ctx = b.dim();
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = b.intensity * alpha;
  ctx.translate(x, y - 12);
  ctx.scale(direction * 1.22, 1.3);
  ctx.rotate(pitch);
  torso(ctx, 0, 5);
  profile(ctx, 9, 2);
  ctx.restore();
}
