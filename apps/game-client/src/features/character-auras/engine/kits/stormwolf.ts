import type { Brush, TipFrame } from "../decor";
import { smoothstep, TAU } from "../math";
import { drawDot, pixelGlint, pixelLine, plot } from "../paint";
import { restingPose, type Pursuit, type TrailingSprings } from "../physics";
import type { AuraPlacement } from "../placement";
import { span, type AuraKit } from "./kit";

import { drawWolf, wolfEcho, BLUE, WHITE, ICE, WOLF_STRIDE } from "./wolf";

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
  const leadX = leapX(bound, phase, direction);
  const leadY = leapY(bound, phase);

  for (let i = 2; i >= 1; i--) {
    const t = Math.max(0, phase - i * 0.2);
    const dx = leapX(bound, t, direction);
    const dy = leapY(bound, t);
    wolfEcho(
      b,
      x + dx,
      y + dy,
      direction * bound.side,
      pitchAt(bound, t),
      0.63 - i * 0.18,
    );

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
  ctx.fillStyle = "#050b21";
  ctx.globalAlpha = b.intensity * shadow * 0.83;
  ctx.fillRect(Math.round(wx) - 12, Math.round(wy) - 1, 24, 3);
  ctx.fillRect(Math.round(wx) - 9, Math.round(wy) - 2, 18, 5);
  ctx.globalAlpha = 1;
  const charge = Math.max(0, Math.sin(b.time * 6));

  if (shadow > 0.7) {
    arcFlash(b, wx - 9, wy + 1, 18, 0, charge * 0.32 + brake * 0.35);
    drawDot(
      b.lit(),
      wx,
      wy - 1,
      15,
      BLUE,
      b.intensity * (0.13 + charge * 0.23),
    );
    skid(b, wx, wy, facing, Math.max(brake, run * 0.45));
  }
}

function heading(burst: number, direction: number, lag: number) {
  const turn =
    smoothstep(0.28 + lag, 0.39 + lag, burst) -
    smoothstep(0.54 + lag, 0.65 + lag, burst) +
    smoothstep(0.79 + lag, 0.9 + lag, burst);

  return direction * Math.PI * (turn - 0.5);
}

const positions = {
  down: { x: -30, y: -6 },
  up: { x: 24, y: 10 },
  left: { x: 24, y: 5 },
  right: { x: -24, y: 5 },
};

function chain(
  offsets: TrailingSprings["offsets"] | undefined,
  facing: keyof typeof positions | undefined,
) {
  const [
    lead = restingPose(facing),
    chest = lead,
    hips = chest,
    tail = hips,
    tip = tail,
  ] = offsets ?? [];

  return { lead, chest, hips, tail, tip };
}

function pawTracks(b: Brush, place: AuraPlacement, pursuit: Pursuit) {
  for (const track of pursuit.tracks) {
    const x = track.x - place.viewX;
    const y = track.y - place.viewY;

    if (Math.hypot(x - place.feetX, y - place.feetY) > 61) continue;
    const a = (1 - track.age / 0.35) * b.intensity;
    const dx = -Math.sin(track.angle);
    const dy = Math.cos(track.angle);
    pixelLine(b.dim(), x - 1, y + 1, x + 1, y + 1, BLUE, a, a);
    pixelLine(b.lit(), x - 1, y, x + 1, y, ICE, a, a);

    for (let i = -1; i <= 1; i++)
      plot(b.lit(), x + dx * 2 + i * dy * 2, y + dy * 2 - i * dx * 2, WHITE, a);
  }

  const turn = pursuit.turn;

  if (!turn) return;
  const x = turn.x - place.viewX;
  const y = turn.y - place.viewY;

  if (Math.hypot(x - place.feetX, y - place.feetY) > 58) return;
  const dx = -Math.sin(turn.angle);
  const dy = Math.cos(turn.angle);
  const age = turn.age / 0.48;
  const power = turn.strength * (1 - age);

  for (const side of SIDES) {
    const px = x + dy * side * 4;
    const py = y - dx * side * 4;
    const slip = 6 + 9 * age;
    pixelLine(
      b.dim(),
      px,
      py + 1,
      px + slip * dx,
      py + 1 + slip * dy,
      BLUE,
      power,
      0,
    );
    pixelLine(b.lit(), px, py, px + slip * dx, py + slip * dy, ICE, power, 0);
  }

  discharge(b, x, y, age);
}

function howlRings(b: Brush, x: number, y: number, pursuit: Pursuit) {
  if (!pursuit.howl) return;
  const side = pursuit.side;
  const sx = x + side * 14;
  const sy = y - 25;

  for (let i = 0; i < 3; i++) {
    const t = (1 - pursuit.howl) * 1.65 - i * 0.25;

    if (t <= 0 || t >= 1) continue;
    const a = (1 - t) * b.intensity;
    const r = 3 + t * 17;

    for (let j = -8; j <= 8; j++) {
      const angle = j * 0.083 - 0.94;
      const px = sx + side * Math.cos(angle) * r;
      const py = sy + Math.sin(angle) * r;
      plot(b.dim(), px, py + 1, BLUE, a);
      plot(b.lit(), px, py, j % 3 ? WHITE : ICE, a);
    }

    pixelGlint(b.lit(), sx, sy, 3, WHITE, ICE, a);
  }
}

function turnToward(angle: number, to: number, amount: number) {
  const turn = to - angle;

  return angle + (turn - TAU * Math.round(turn / TAU)) * amount;
}

function leapDirection(facing?: keyof typeof positions) {
  return facing === "left" || facing === "up" ? -1 : 1;
}

function boundAt(burst: number) {
  return burst < 0.34 ? APPROACH : burst < 0.6 ? VAULT : DIVE;
}

function airborne(burst: number) {
  return smoothstep(0, 0.14, burst) * (1 - smoothstep(0.82, 1, burst));
}

export const stormwolf: AuraKit = {
  companion: {
    positions,
    stride: WOLF_STRIDE,
    leap(burst, facing, start) {
      const bound = boundAt(burst);
      const flight = span(burst, bound.start, bound.end);
      const lock = airborne(burst);
      const retreat = smoothstep(0.82, 1, burst);

      return {
        x:
          start.x * (1 - lock) +
          leapX(bound, flight, leapDirection(facing)) * lock,
        y:
          start.y * (1 - lock) +
          leapY(bound, flight) * lock +
          10 * Math.sin(retreat * Math.PI),
      };
    },
  },
  burst: { length: 3.8, release: APEX },
  springStiffness: [43, 21, 10, 4, 1.8],
  scenery(b, place, front, burst, burstFacing, pursuit) {
    if (burst < 0) {
      if (!front) pawTracks(b, place, pursuit);

      return;
    }

    const direction = leapDirection(burstFacing);
    const bound = boundAt(burst);
    const flight = span(burst, bound.start, bound.end);
    const x = place.feetX;
    const y = place.feetY;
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
      lightningGate(b, x, gateY, burst, true, -direction);
    } else
      discharge(
        b,
        x + direction * RANGE,
        y + DIVE.to,
        (burst - DIVE.end) / 0.18,
      );
  },
  pieces(b, place, front, burst, offsets, burstFacing, pursuit) {
    if (!pursuit || front !== pursuit.offsetY > 10) return;

    const { lead, chest, hips, tail, tip } = chain(offsets, place.facing);
    const direction = leapDirection(burstFacing);
    const retreat = smoothstep(0.82, 1, burst);
    const lock = airborne(burst);
    const bound = boundAt(burst);
    const flight = span(burst, bound.start, bound.end);
    const depth = Math.cos(hips.angle);
    const pivot = Math.abs(Math.sin((lead.angle - hips.angle) * 0.5));

    const brake = Math.min(
      1,
      pivot * 1.6 + Math.max(0, hips.stride - lead.stride) * 1.6,
    );

    const { plant, kick } = pursuit;

    const run =
      Math.min(1, pursuit.speed / 80 + Math.sin(retreat * Math.PI)) *
      (1 - lock) *
      (1 - plant * 0.85);

    const stride = pursuit.stride + Math.sin(retreat * Math.PI) * 4;
    const wx = place.feetX;
    const wy = place.feetY;

    const wave = (b.time * TAU) / 5;
    const idle = (1 - run) * (1 - lock);
    const ready = depth * idle;

    const aim = (angle: number, delay: number) =>
      turnToward(angle, heading(burst, direction, delay), lock);

    const watch = pursuit.attention * (1 - run * 0.75);
    const sniff = Math.sin(Math.PI * pursuit.sniff);

    const faceMenu = (angle: number, amount: number) =>
      turnToward(angle, (-pursuit.side * Math.PI) / 2, watch * amount);

    const gaze = faceMenu(aim(lead.angle - 0.49 * ready, -0.025), 1);
    const spine = faceMenu(aim(chest.angle - 0.8 * ready, 0), 0.85);
    const facing = -Math.sin(spine);

    const crouch =
      Math.max(
        smoothstep(0.05, APPROACH.start, burst) *
          (1 - smoothstep(APPROACH.start, 0.2, burst)),
        Math.max(0, 1 - Math.abs(burst - APPROACH.end) * 14),
        Math.max(0, 1 - Math.abs(burst - VAULT.end) * 14),
        Math.max(0, 1 - Math.abs(burst - DIVE.end) * 12),
      ) +
      Math.max(plant, brake * 0.58, sniff * 0.62) * (1 - lock);

    const howl =
      Math.max(0, Math.sin(wave) - 0.55) * idle * (1 - watch) +
      Math.sin(Math.PI * pursuit.howl) * 0.52;

    const look =
      0.17 * depth * (1 - lock) +
      0.24 * run -
      0.24 * crouch -
      howl * 1.7 -
      watch * 0.35 +
      sniff * 0.82;

    const glide = Math.sin(flight * Math.PI) * lock;
    pawCharge(b, wx, wy, burst, facing, brake, run);
    drawWolf(b, wx, wy, {
      gaze,
      spine,
      hips: faceMenu(aim(hips.angle - 0.92 * ready, 0.025), 0.64),
      tail: faceMenu(aim(tail.angle - 0.89 * ready, 0.05), 0.6),
      tip:
        faceMenu(aim(tip.angle - 0.7 * ready, 0.08), 0.56) +
        sniff * Math.sin(pursuit.sniff * TAU * 2),
      plant,
      kick,
      run,
      stride,
      crouch,
      glide,
      pitch: pitchAt(bound, flight) * direction * bound.side * lock,
      brake,
      look,
    });
    howlRings(b, wx, wy, pursuit);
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
  const angle = (-side * Math.PI) / 2;
  drawWolf(b, x, y, {
    gaze: angle,
    spine: angle,
    hips: angle,
    tail: angle,
    tip: angle,
    plant: 0,
    kick: 0,
    run: 1,
    stride: phase * TAU * 4,
    crouch: 0,
    glide: 0,
    pitch: 0,
    brake: 0,
    look: 0,
  });
  ctx.restore();
  arcFlash(b, x, y, -side * 19, 0, 0.7);
  pixelGlint(b.lit(), x + side * 13, y - 5, 3, WHITE, ICE, a);
}
