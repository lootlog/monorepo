import type { Brush, TipFrame } from "../decor";
import { smoothstep, TAU, type Rgb } from "../math";
import { drawDot, pixelGlint, pixelLine, spritePose } from "../paint";
import { restingPose } from "../physics";
import { span, type AuraKit } from "./kit";

const BLUE: Rgb = [44, 104, 255];

const ICE: Rgb = [87, 220, 255];

const WHITE: Rgb = [238, 255, 255];

const FUR = {
  x: [6, 14, 53],
  n: [17, 39, 114],
  c: [31, 74, 199],
  b: BLUE,
  i: ICE,
  w: WHITE,
} satisfies Record<string, Rgb>;

const APPROACH = { start: 0.16, end: 0.3, from: -2, to: -15, lift: 6, side: 1 };

const VAULT = {
  start: 0.4,
  end: 0.56,
  from: APPROACH.to,
  to: -37,
  lift: 20,
  side: -1,
};

const DIVE = {
  start: 0.66,
  end: 0.76,
  from: VAULT.to,
  to: 4,
  lift: 2,
  side: 1,
};

const APEX = (VAULT.start + VAULT.end) / 2;

const GATE_HEIGHT = (VAULT.from + VAULT.to) / 2 - VAULT.lift - 13;

const RANGE = 32;

type Bound = typeof APPROACH;

function leapX(bound: Bound, phase: number, direction: number) {
  return RANGE * direction * bound.side * (2 * phase - 1);
}

function leapY(bound: Bound, phase: number) {
  return (
    bound.from +
    (bound.to - bound.from) * phase -
    4 * phase * (1 - phase) * bound.lift
  );
}

function pitchAt(bound: Bound, phase: number) {
  return (
    Math.sin(Math.PI * phase) *
    Math.atan2(
      bound.to - bound.from + 4 * (2 * phase - 1) * bound.lift,
      RANGE * 2,
    )
  );
}

const SIDES = [-1, 1] as const;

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

function arcFlash(
  b: Brush,
  x: number,
  y: number,
  dx: number,
  dy: number,
  power: number,
) {
  if (power < 0.08) return;
  const lit = b.lit();
  const alpha = b.intensity * power;
  let px = x;
  let py = y;

  for (let i = 1; i <= 6; i++) {
    const t = i / 6;
    const zig = i === 6 ? 0 : Math.sin(b.tick + i * 4) * 0.16;
    const tx = x + dx * t + dy * zig;
    const ty = y + dy * t - dx * zig;
    pixelLine(lit, px, py + 1, tx, ty + 1, BLUE, alpha, alpha);
    pixelLine(lit, px, py, tx, ty, i % 2 ? ICE : WHITE, alpha, alpha);
    px = tx;
    py = ty;
  }
}

function brushTail(
  ctx: CanvasRenderingContext2D,
  wave: number,
  bend: number,
  speed: number,
) {
  for (let i = 0; i <= 13; i++) {
    const t = i / 13;
    const x = -7 - i;

    const y = Math.round(
      t * (bend + 1 - speed * 2 + 5 * Math.sin(wave - 3 * t)) +
        3 * Math.sin(t * Math.PI * 1.5),
    );

    const r = Math.round((1 - t) * 2 + Math.sin(t * Math.PI) * 3.2);
    ctx.fillStyle = "#07103c";
    ctx.fillRect(x, y - r, 1, r * 2 + 2);
    ctx.fillStyle = i > 10 ? "#68eaff" : "#2554d8";
    ctx.fillRect(x, y - r, 1, r * 2);
    ctx.fillStyle = i > 8 ? "#ecffff" : "#54dfff";
    ctx.fillRect(x, y - r, 1, i % 4 === 2 ? 3 : 1);
  }
}

function leg(
  ctx: CanvasRenderingContext2D,
  front: boolean,
  near: boolean,
  step: number,
  floor: number,
  reach: number,
  drift: number,
) {
  const x = front ? 6 : -6;
  const dx = (front ? 1 : -1) * reach + step * 4 + drift + (near ? -1 : 1);
  const px = x + Math.round(dx);
  const py = Math.round(floor);
  const knee = Math.round(x + dx * 0.45 + (front ? -1 : 2));
  const joint = Math.round(py * 0.54);
  ctx.strokeStyle = "#081443";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, 1);
  ctx.lineTo(knee, joint);

  if (!front) ctx.lineTo(px - 1, py - 2);
  ctx.lineTo(px, py);
  ctx.stroke();
  ctx.strokeStyle = near ? "#3264e7" : "#172b88";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = near ? "#bafaff" : "#58b4f1";
  ctx.fillRect(px - 1, py - 1, 3, 1);
  ctx.fillRect(px, py - 2, 1, 1);
}

function wolf(
  b: Brush,
  x: number,
  y: number,
  facing: number,
  run: number,
  crouch = 0,
  flight = 0,
  bend = 0,
  drift = 0,
  look = 0,
  vertical = 0,
  pitch = 0,
) {
  const ctx = b.dim();
  const stride = b.time * TAU * 2;
  const lift = Math.sin(stride) * run;
  const glide = Math.sin(flight * Math.PI);

  const height =
    10 +
    Math.abs(lift) * 2 -
    4 * crouch -
    run * 1.5 +
    0.52 * Math.sin(b.time * 4);

  const floor = height - glide * 6;
  const reach = 8 * glide + 2 * crouch;
  const step = Math.cos(stride) * run;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = b.intensity;
  ctx.translate(Math.round(x), Math.round(y - 1.3 * height));
  ctx.scale(facing * 1.23, 1.3);
  ctx.rotate(pitch + drift * 0.038);
  ctx.scale(1 - 0.1 * Math.abs(vertical), 1);
  brushTail(ctx, b.time * 4, bend, run + glide);

  for (const phase of SIDES) {
    const near = phase > 0;
    const stepHeight = phase * lift * 4;
    const advance = step * phase;
    leg(
      ctx,
      true,
      near,
      advance,
      floor - Math.max(0, stepHeight) + vertical,
      reach,
      drift,
    );
    leg(
      ctx,
      false,
      near,
      -advance,
      floor - Math.max(0, -stepHeight) - vertical,
      reach,
      drift,
    );

    if (!near) torso(ctx, 0, 5);
  }

  const chin = Math.round(
    1 + 2 * crouch + 3 * glide + lift + Math.sin(b.time * 3) + look * 2,
  );

  ctx.translate(
    9 + Math.round(Math.min(0, look) * 3),
    chin + Math.round(2 * vertical),
  );
  ctx.rotate(look - pitch * 0.8);
  ctx.fillStyle = "#09153f";
  ctx.beginPath();
  ctx.ellipse(-1, -6, 6, 6, 0, 0, TAU);
  ctx.fill();
  profile(ctx, 0, 0);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(1, -8, 2, 1);
  ctx.fillStyle = "#ffcf49";
  ctx.fillRect(0, -9, 2, 1);
  ctx.restore();
  drawDot(b.lit(), x, y - height, 24, BLUE, 0.18 * b.intensity);

  if (glide > 0.1) {
    for (let i = 0; i < 3; i++) {
      const age = (b.time * 2 + i * 0.33) % 1;
      const pawX = x - facing * (6 + i * 5 + 12 * age);
      const pawY = y - i * 3 - age * 5;
      pixelLine(
        b.lit(),
        pawX,
        pawY,
        pawX - facing * 8,
        pawY - 2,
        i === 0 ? WHITE : ICE,
        b.intensity * glide * (1 - age),
        0,
      );
    }
  }
}

function lightningGate(
  b: Brush,
  x: number,
  y: number,
  burst: number,
  near: boolean,
  direction: number,
) {
  const power =
    smoothstep(0.24, VAULT.start, burst) * (1 - smoothstep(0.54, 0.65, burst));

  if (power <= 0) return;
  const arc = near ? b.lit() : b.dim();
  const flash = Math.max(0, 1 - 20 * Math.abs(burst - APEX));
  const r = 14 * power + 2 * flash;
  const sign = near ? -direction : direction;
  let px = x;
  let py = y - r;

  for (let i = 1; i <= 16; i++) {
    const angle = (Math.PI * i) / 16;
    const radius = r + Math.sin((i + b.tick) * 4) * 1.8;
    const dx = x + sign * Math.sin(angle) * radius * 0.52;
    const dy = y - Math.cos(angle) * radius;
    const alpha = b.intensity * power;
    pixelLine(arc, px + sign, py, dx + sign, dy, BLUE, alpha, alpha);
    pixelLine(arc, px, py, dx, dy, i % 3 ? WHITE : ICE, alpha, alpha);

    if ((i + b.tick) % 5 === 0)
      pixelGlint(arc, dx, dy, 2 + flash * 3, WHITE, ICE, alpha);
    px = dx;
    py = dy;
  }

  drawDot(
    arc,
    x,
    y + sign * r,
    12 + flash * 2,
    BLUE,
    power * b.intensity * 0.8,
  );
}

function discharge(b: Brush, x: number, y: number, age: number) {
  if (age < 0 || age > 1) return;
  const lit = b.lit();
  const alpha = (1 - age) * b.intensity;
  drawDot(lit, x, y, 22, ICE, alpha * 0.66);

  for (let i = 0; i < 15; i++) {
    const dx = (i - 7) * 2.8;
    const dy = 6 + ((i * 13) % 17);
    const px = x + dx * age;
    const py = y - dy * 4 * age * (1 - age);
    pixelLine(
      lit,
      px,
      py,
      px - dx * 0.12,
      py + dy * (1 - age * 2) * 0.4,
      i % 2 ? WHITE : ICE,
      alpha,
      0,
    );
  }
}

function stepBolt(
  b: Brush,
  x: number,
  y: number,
  burst: number,
  arrival: number,
  departure: number,
) {
  const opening = smoothstep(arrival - 0.1, arrival, burst);
  const close = smoothstep(departure, departure + 0.07, burst);
  const energy = opening * (1 - close);

  if (energy <= 0) return;
  const lit = b.lit();
  const base = b.dim();
  const radius = Math.round(16 * energy);
  const a = energy * b.intensity;
  base.globalAlpha = a;
  base.fillStyle = "#091854";
  base.fillRect(Math.round(x) - radius, Math.round(y), radius * 2, 4);
  base.globalAlpha = 1;
  pixelLine(lit, x - radius, y, x + radius, y, WHITE, a, a);
  arcFlash(b, x - radius, y + 2, radius * 2, 1, energy * 0.82);

  for (const side of SIDES) {
    const edge = x + side * radius;
    pixelGlint(lit, edge, y, 3, WHITE, ICE, a);
    pixelLine(lit, edge, y + 2, x, y + 7, BLUE, a, 0);
  }

  drawDot(lit, x, y, 23, BLUE, a * 0.55);
  discharge(b, x, y, (burst - arrival) / 0.11);
}

function echoes(
  b: Brush,
  x: number,
  y: number,
  bound: Bound,
  phase: number,
  direction: number,
) {
  if (phase <= 0 || phase >= 1) return;
  const ctx = b.dim();
  const leadX = leapX(bound, phase, direction);
  const leadY = leapY(bound, phase);

  for (let i = 2; i >= 1; i--) {
    const t = Math.max(0, phase - i * 0.2);
    const dx = leapX(bound, t, direction);
    const dy = leapY(bound, t);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = b.intensity * (0.63 - i * 0.18);
    ctx.translate(x + dx, y + dy - 12);
    ctx.scale(direction * bound.side * 1.22, 1.3);
    ctx.rotate(pitchAt(bound, t));
    torso(ctx, 0, 5);
    profile(ctx, 9, 2);
    ctx.restore();

    if (i === 2) arcFlash(b, x + dx, y + dy - 10, leadX - dx, leadY - dy, 0.82);
  }
}

function skid(b: Brush, x: number, y: number, side: number, force: number) {
  if (force < 0.12) return;
  const lit = b.lit();

  for (let i = 0; i < 8; i++) {
    const t = (b.time * 2.7 + i * 0.37) % 1;
    const px = x - side * (4 + t * 18);
    const py = y - t * (1 - t) * (10 + ((i * 19) % 28));
    pixelLine(
      lit,
      px,
      py,
      px - side * 5 * force,
      py - 2,
      i % 2 ? ICE : WHITE,
      force * b.intensity * (1 - t),
      0,
    );
  }
}

function pawCharge(
  b: Brush,
  wx: number,
  wy: number,
  burst: number,
  facing: number,
  brake: number,
  run: number,
) {
  const shadow =
    1 -
    smoothstep(0, APPROACH.start, burst) +
    smoothstep(0.72, DIVE.end, burst);

  const ctx = b.dim();
  ctx.fillStyle = "#091343";
  ctx.globalAlpha = b.intensity * shadow * 0.65;
  ctx.fillRect(Math.round(wx) - 12, Math.round(wy) - 1, 24, 2);
  ctx.fillRect(Math.round(wx) - 9, Math.round(wy) - 2, 18, 4);
  ctx.globalAlpha = 1;
  const charge = Math.max(0, Math.sin(b.time * 6));

  if (shadow > 0.7) {
    arcFlash(b, wx - 9, wy + 1, 18, 0, charge * 0.5 + run * 0.28);
    drawDot(
      b.lit(),
      wx,
      wy - 1,
      15,
      BLUE,
      b.intensity * (0.28 + charge * 0.32),
    );
    skid(b, wx, wy, facing, Math.max(brake, run * 0.72));
  }
}

function facingAt(
  burst: number,
  bound: Bound,
  lock: number,
  direction: number,
  followX: number,
) {
  if (burst >= 0.82 && burst < 0.96) return -direction;

  if (lock > 0.5) return direction * bound.side;

  return followX > 0 ? -1 : 1;
}

export const stormwolf: AuraKit = {
  burst: { length: 5, release: APEX },
  springStiffness: [38, 24, 10],
  pieces(b, place, front, burst, offsets, burstFacing) {
    const lead = offsets?.[0] ?? restingPose(place.facing);
    const paws = offsets?.[1] ?? lead;
    const tail = offsets?.[2] ?? lead;
    const direction = burstFacing === "left" || burstFacing === "up" ? -1 : 1;
    const tilt = Math.cos(lead.angle);
    const prepare = smoothstep(0, 0.14, burst);
    const retreat = smoothstep(0.82, 1, burst);
    const lock = prepare * (1 - retreat);
    const wave = (b.time * TAU) / 5;
    const path = (lead.side - tilt) / (1 + 0.8 * Math.abs(lead.side * tilt));
    const followX = path * (RANGE + Math.sin(wave * 2) * 1.3) + lead.lagX * 2;
    const followY = 3 - tilt * 7 + lead.lagY * 6 + Math.sin(wave) * 2;
    const bound = burst < 0.34 ? APPROACH : burst < 0.6 ? VAULT : DIVE;
    const flight = span(burst, bound.start, bound.end);
    const x = place.feetX + lead.lagX * 3 * lock;
    const y = place.feetY + lead.lagY * 2 * lock;

    const wx =
      x + followX * (1 - lock) + leapX(bound, flight, direction) * lock;

    const wy =
      y +
      followY * (1 - lock) +
      leapY(bound, flight) * lock +
      10 * Math.sin(retreat * Math.PI);

    const gateY = y + GATE_HEIGHT;

    if (!front) {
      lightningGate(b, x, gateY, burst, false, -direction);
      stepBolt(
        b,
        x + direction * RANGE,
        y + APPROACH.to,
        burst,
        APPROACH.end,
        VAULT.start,
      );
      stepBolt(
        b,
        x - direction * RANGE,
        y + VAULT.to,
        burst,
        VAULT.end,
        DIVE.start,
      );
      echoes(b, x, y, bound, flight, direction);
      discharge(b, x - direction * RANGE, y, (burst - APPROACH.start) / 0.11);
    }

    const clearOfFace =
      Math.abs(wx - place.feetX) > 29 || wy > place.feetY + 11;

    const ahead = clearOfFace && wy > place.feetY;

    if (front === ahead) {
      const brake = Math.abs(paws.turn);

      const run = Math.min(
        1,
        (paws.stride + brake) * (1 - lock) + Math.sin(retreat * Math.PI),
      );

      const facing = facingAt(burst, bound, lock, direction, followX);

      const crouch = Math.max(
        smoothstep(0.05, APPROACH.start, burst) *
          (1 - smoothstep(APPROACH.start, 0.2, burst)),
        Math.max(0, 1 - Math.abs(burst - APPROACH.end) * 14),
        Math.max(0, 1 - Math.abs(burst - VAULT.end) * 14),
        Math.max(0, 1 - Math.abs(burst - DIVE.end) * 12),
        brake * (1 - lock) * 0.65,
      );

      const bend = tail.lagY * 4 + tail.turn * 5 + tail.lagX * facing * 3;
      const drift = (paws.turn * 2 + paws.lagX * 2) * facing;
      const vertical = (1 - lock) * tilt;
      const howl = Math.max(0, Math.sin(wave) - 0.55) * (1 - run) * (1 - lock);

      const look =
        (0.17 * tilt - lead.lagY * 0.2) * (1 - lock) -
        0.24 * crouch -
        howl * 1.7;

      pawCharge(b, wx, wy, burst, facing, brake, run);
      wolf(
        b,
        wx,
        wy,
        facing,
        run,
        crouch,
        flight,
        bend,
        drift,
        look,
        vertical,
        pitchAt(bound, flight),
      );
    }

    if (!front) lightningGate(b, x, gateY, burst, true, -direction);
    else
      discharge(
        b,
        x + direction * RANGE,
        y + DIVE.to,
        (burst - DIVE.end) / 0.18,
      );
  },
};

export function drawTipStormwolf({ b, T, L, W, a }: TipFrame) {
  const turn = (b.time / 4) % 1;
  const side = turn < 0.5 ? 1 : -1;
  const phase = (turn * 2) % 1;
  const x = L + W / 2 - side * (W / 2 - 12) * Math.cos(phase * Math.PI);
  const y = T - 2 - 2 * Math.sin(phase * Math.PI);
  const ctx = b.dim();
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(0.62, 0.62);
  ctx.translate(-Math.round(x), -Math.round(y));
  wolf(b, x, y, side, 1);
  ctx.restore();
  arcFlash(b, x, y, -side * 19, 0, 0.7);
  pixelGlint(b.lit(), x + side * 13, y - 5, 3, WHITE, ICE, a);
}
