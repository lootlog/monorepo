import glenUrl from "./glen.webp";
import guardianUrl from "./guardian.webp";

type Brush = CanvasRenderingContext2D;

const { sin, cos, PI } = Math;

export type Guardian = Awaited<ReturnType<typeof loadGuardian>>;

export async function loadGuardian() {
  const sprite = new Image();
  const glen = new Image();
  glen.src = glenUrl;
  await glen.decode();

  const model = await import("./fox-renderer")
    .then(({ createFox }) => createFox())
    .catch(() => undefined);

  if (!model) {
    sprite.src = guardianUrl;
    await sprite.decode();
  }

  return { sprite, model };
}

function ease(value: number) {
  const t = Math.max(0, Math.min(1, value));

  return t * t * (3 - 2 * t);
}

function pulse(time: number, duration: number) {
  if (time < 0 || time > duration) return 0;

  return sin((PI * time) / duration) ** 2;
}

export const guardianActions = [
  "auto",
  "look",
  "groom",
  "firefly",
  "sleep",
] as const;

export type GuardianAction = (typeof guardianActions)[number];

export const guardianCycle = (seconds: number) => seconds % 89;

const bowFrames = [
  [412, 579, 1, 415, 167],
  [825, 579, 1, 395, 177],
  [1277, 565, 0.96, 395, 167],
  [1675, 565, 0.96, 385, 170],
  [2062, 565, 0.96, 395, 167],
  [1277, 1140, 0.96, 385, 167],
  [1669, 1140, 0.96, 390, 167],
  [2062, 1140, 0.96, 395, 167],
  [412, 1145, 1, 395, 167],
  [806, 1145, 1, 405, 167],
] as const;

function hold(
  time: number,
  start: number,
  enter: number,
  leave: number,
  end: number,
) {
  return ease((time - start) / enter) * ease((end - time) / (end - leave));
}

function groomingStroke(cycle: number) {
  if (cycle < 12.02) return (cycle - 11.46) / 0.53;

  if (cycle < 12.69) return (cycle - 12.04) / 0.46;

  return (cycle - 12.69) / 0.51;
}

function breathPhase(seconds: number) {
  return seconds * 1.86 + 0.41 * sin(seconds * 0.76);
}

function poseCycle(action: GuardianAction, time: number, elapsed: number) {
  switch (action) {
    case "look":
      return 2 + (elapsed % 6);
    case "groom":
      return 9.8 + (elapsed % 7);
    case "firefly":
    case "sleep":
      return 0;
    case "auto": {
      const beat = guardianCycle(time);

      return beat > 70 ? 0 : beat >= 54 ? beat - 54 : beat;
    }
  }
}

export function paintGuardian(
  c: Brush,
  { sprite, model }: Guardian,
  time: number,
  rest: number,
  follow: number,
  breeze: number,
  depth: number,
  action: GuardianAction,
  elapsed: number,
) {
  const cycle = depth === 0 ? 0 : poseCycle(action, time, elapsed);

  const groom = hold(cycle, 10.24, 1.18, 13.2, 14.42);

  const sleep = ease(rest);
  const attention = (1 - sleep) * depth;

  const breathingAt = (seconds: number) => {
    const phase = breathPhase(seconds);
    const inhale = sin(phase - 0.38 * cos(phase));

    return (inhale * (1 - sleep) + 0.73 * sleep * sin(seconds * 1.38)) * depth;
  };

  const breath = breathingAt(time);
  const listen = time % 13;
  const perk = pulse(listen - 1.31, 1.64) * attention;

  const sniff =
    (pulse(listen - 2.03, 0.39) + 0.66 * pulse(listen - 2.54, 0.32)) *
    attention;

  const blink = Math.max(
    pulse(time % 5.86, 0.34),
    pulse((time % 17.58) - 0.51, 0.29),
  );

  const close = Math.max(ease((rest - 0.26) * 2.4), ease(blink * 1.9));
  const stroke = groomingStroke(cycle);
  const lick = pulse(stroke, 1);

  const twitch = (at: number) =>
    pulse(at, 0.38) - 0.24 * pulse(at - 0.32, 0.29);

  const near =
    attention *
      (twitch(listen - 1.2) +
        0.42 * twitch(listen - 1.87) +
        0.52 * hold(cycle, 2.1, 0.35, 3.3, 4.18) +
        0.19 * sin(1.38 * time)) +
    sleep *
      depth *
      (0.66 * twitch((time % 6.7) - 2.8) + 0.11 * sin(time * 1.13));

  const far =
    attention *
      (0.85 * twitch((time % 9.7) - 4.13) +
        0.54 * hold(listen, 1.48, 0.21, 1.96, 2.62) -
        0.18 * sin(1.03 * time)) +
    sleep *
      depth *
      (0.72 * twitch((time % 5.3) - 0.37) - 0.12 * sin(time * 1.48));

  c.save();
  c.globalAlpha = 1;
  const shadow = c.createRadialGradient(0, 0, 0, 0, 0, 115);
  shadow.addColorStop(0, "#150d21ed");
  shadow.addColorStop(1, "#150d2100");
  c.save();
  c.translate(264, 665);
  c.scale(1, 0.19);
  c.fillStyle = shadow;
  c.fillRect(-116, -116, 232, 232);
  c.restore();

  if (model) {
    const turn = (at: number) =>
      hold(at, 2.1, 1.18, 5.25, 6.83) + hold(at, 29.8, 0.87, 31.25, 32.53);

    const look = turn(cycle) * (1 - sleep);
    const shoulder = turn(cycle - 0.18) * (1 - sleep);

    const relaxedPitch =
      (0.27 -
        0.52 * follow * attention * (1 - ease(rest * 4)) +
        0.11 * perk +
        0.056 * sniff) *
        (1 - look) -
      0.145 * look -
      0.105 * Math.sin(Math.PI * look) -
      sleep * 0.51 -
      0.27 * pulse(rest - 0.01, 0.64) +
      0.031 * breath;

    const glance = hold(cycle, 9.84, 0.93, 13.88, 15.58);
    const bend = hold(cycle, 10.16, 1.38, 13.22, 15.19);
    const load = hold(cycle, 10.05, 1.21, 13.59, 15.47);
    const swivel = hold(cycle, 10.02, 1.34, 13.57, 15.2);
    const gaze = hold(cycle, 9.91, 1.28, 13.69, 15.18);
    const gather = hold(cycle, 9.81, 1.34, 13.96, 15.76);

    const strength = 1 - 0.16 * pulse(cycle - 11.9, 0.78);
    const dip = strength * hold(stroke, -0.03, 0.41, 0.49, 0.97);

    const pull =
      strength * hold(groomingStroke(cycle - 0.1), 0.09, 0.45, 0.55, 1);

    const recoil = pulse(groomingStroke(cycle - 0.32), 0.88);
    const tipRipple = pulse(groomingStroke(cycle - 0.42), 0.95);

    const pitch =
      relaxedPitch * (1 - glance) -
      0.59 * glance -
      0.46 * bend -
      0.135 * dip +
      0.075 * pull;

    const sweep = (delay: number) => {
      const beat = (time + 18 - delay) % 18;

      return (
        attention *
        (1 - gather) *
        (pulse(beat - 1, 2.65) +
          0.36 * pulse(beat - 3.4, 1.24) +
          0.68 * pulse(beat - 8.6, 2.24) +
          0.44 * pulse(beat - 14.2, 1.8))
      );
    };

    const rendered = model.render(c, {
      time,
      breath,
      ruff: breathingAt(time - 0.19),
      sleep: rest,
      attention,
      look,
      shoulder,
      pitch,
      groom: bend,
      load,
      swivel,
      gaze,
      gather,
      brace: pulse(cycle - 13.42, 1.94),
      liftPaw: pulse(cycle - 14.57, 0.53),
      plant: pulse(cycle - 15.03, 0.54),
      pawSwing: pulse(cycle - 14.68, 0.38) - 0.48 * pulse(cycle - 14.57, 0.28),
      dip,
      pull,
      recoil,
      tipRipple,
      jaw: hold(stroke, 0, 0.24, 0.62, 1),
      extension: hold(stroke, 0.07, 0.27, 0.64, 0.94),
      drag: strength * hold(stroke, 0.26, 0.39, 0.67, 1),
      contact: strength * hold(stroke, 0.27, 0.12, 0.62, 0.81),
      near: near - 0.45 * gaze + 0.17 * bend + 0.18 * pull,
      far: far - 0.3 * swivel + 0.13 * recoil,
      blink: Math.max(
        close,
        ease(bend) * (0.66 + 0.32 * lick),
        pulse(cycle - 4.77, 0.29),
      ),
      tail: sweep(0),
      tip: sweep(0.44),
      wind: breeze * attention,
    });

    if (!rendered && !sprite.src) sprite.src = guardianUrl;

    if (rendered || !sprite.naturalWidth) {
      c.restore();

      return;
    }
  }

  const bow = groom * 9;

  const shift = (at: number) =>
    attention *
    (hold(at, 2.15, 1.42, 4.12, 6.34) + 0.68 * pulse(at - 29.6, 2.72));

  const weight = shift(cycle);
  const stretch = shift(cycle - 0.24);
  const settleBack = pulse(cycle - 5.85, 1.55) * attention;
  const reach = ease(bow);

  const sheet = 1254;
  const scale = sprite.naturalWidth / (2 * sheet);

  const draw = (
    x: number,
    y: number,
    width: number,
    height: number,
    dx: number,
    dy: number,
    size: number,
  ) => {
    c.drawImage(
      sprite,
      x * scale,
      y * scale,
      width * scale,
      height * scale,
      dx,
      dy,
      width * size,
      height * size,
    );
  };

  if (bow >= 1) {
    const index = Math.round(bow + lick) - 1;

    const [left, bottom, size, width, anchor] =
      bowFrames[index] ?? bowFrames[0];

    const stride = bow + lick - (index + 1);
    const poseScale = size * 0.55;

    c.save();
    c.translate(anchor, 666);
    c.scale(1, 1 + breath * 0.009 - lick * 0.014);
    const pitch = stride * (index < 2 ? 0.12 : 0.055);
    c.transform(1, 0, -pitch * 0.35, 1 - pitch, 0, 0);
    draw(
      left,
      sheet + bottom - 540,
      width,
      540,
      0,
      -540 * poseScale,
      poseScale,
    );
    c.restore();
  } else {
    const balance = weight * 0.085 + sniff * 0.012 - settleBack * 0.026;

    const pitch =
      balance +
      follow * attention * 0.065 -
      perk * 0.034 +
      sleep * 0.09 +
      reach * 0.042;

    const rise = breath * 3.2 + perk * 6 - stretch * 9 - sleep * 15 - reach * 8;
    const hip = 5 * weight - 2 * settleBack;

    c.save();
    c.translate(256 + hip, 663);
    c.rotate(pitch);
    c.scale(1, 1 + rise / 275);
    c.translate(-89, 3);

    const ear = near;

    const earHeight = 87;
    const base = (earHeight - 540) * 0.55;

    c.save();
    c.translate(0, base);
    c.transform(1, 0, 0.42 * ear + sleep * 0.16, 1 - ear * 0.16, 0, 0);
    draw(21, sheet + 39, 383, earHeight + 2, 0, -earHeight * 0.55, 0.55);
    c.restore();

    draw(21, sheet + 39 + earHeight, 383, 540 - earHeight, 0, base, 0.55);

    if (close > 0) {
      c.save();
      c.translate(150, -234);
      c.globalAlpha = close;
      c.beginPath();
      c.ellipse(0, 0, 11, 6, -0.05, 0, 2 * PI);
      c.clip();
      draw(973, 798, 58, 33, -11, -6, 0.38);
      c.restore();
    }

    c.restore();
  }

  c.save();
  c.translate(191 + 5 * weight - 2 * settleBack, 635);
  const phase = breathPhase(time);
  const tailTime = time % 18;
  const sections = 12;
  const span = 610 / sections;
  let x = -20;
  let y = 0;

  for (let i = 0; i < sections; i++) {
    const u = (i + 0.5) / sections;
    const lag = tailTime - 1.15 * u;
    const lift = pulse(lag - 0.65, 2.45) + 0.65 * pulse(lag - 9, 3.65);
    const settle = pulse(lag - 2.28, 1.82) + 0.55 * pulse(lag - 11.46, 2.12);
    const curl = pulse(lag - 4.42, 1.75) + pulse(lag - 14.2, 1.24);

    const angle =
      0.11 +
      sleep * 0.042 +
      groom * 0.042 -
      shift(cycle - 0.34 - u * 0.55) * u * 0.19 +
      depth * u * (0.055 * sin(phase - 2.7 * u) - breeze * 0.14) +
      attention *
        (1 - groom) *
        (u * (0.18 * settle - 0.61 * lift) - u ** 4 * curl * 0.91);

    c.save();
    c.translate(x, y);
    c.transform(cos(angle), sin(angle), 0, 1, 0, 0);
    draw(632 + i * span, 210, span + 3, 363, 0, -34, 0.282);
    c.restore();
    x += cos(angle) * span * 0.282;
    y += sin(angle) * span * 0.282;
  }

  c.restore();
  c.restore();
}
