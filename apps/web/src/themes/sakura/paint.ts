import { type Guardian, paintGuardian } from "./guardian";
import { paintValley } from "./valley";
import { paintPond } from "./pond";
import { paintRain } from "./rain";
import { paintBough, petal } from "./petals";
import type { SakuraSettings } from "@lootlog/schema/interactive-theme";
import { windAt } from "./weather";

export type Scene = {
  guardian?: Guardian;
  rest?: number;
  time: number;
  idle: number;
  drift: number;
  settings: SakuraSettings;
  light: boolean;
  wide: boolean;
  slot: "feed" | "pond" | "preview" | "navigation" | "vista";
};

type Brush = CanvasRenderingContext2D;

const { sin, cos, PI } = Math;

function glow(
  c: Brush,
  x: number,
  y: number,
  r: number,
  color: string,
  power: number,
  stretch = 1,
) {
  c.save();
  c.translate(x, y);
  c.scale(1, stretch);
  const light = c.createRadialGradient(0, 0, 0, 0, 0, r);
  light.addColorStop(0, color);
  light.addColorStop(1, "transparent");
  c.fillStyle = light;
  c.globalAlpha *= power;
  c.fillRect(-r, -r, r * 2, r * 2);
  c.restore();
}

export function paintGarden(c: Brush, scene: Scene) {
  const { time: t, idle, drift, settings, light, wide, slot } = scene;
  const { width, height } = c.canvas;
  const sidebar = slot === "navigation";
  const feed = slot === "feed";
  const w = wide && !sidebar ? 1380 : 512;
  const h = (w * height) / width;
  const wind = windAt(t);
  const depth = settings.intensity / 100;
  const rare = settings.rare && idle >= 120;
  const wake = 1 + Math.min(0.4, Math.max(0, idle - 30) * 0.04);
  c.setTransform(width / w, 0, 0, height / h, 0, 0);
  c.clearRect(0, 0, w, h);
  c.globalAlpha = depth;

  const breeze = wind.gust(0.4, 4.6);

  paintRain(c, w, h, scene, breeze);

  if (sidebar && wide) {
    sleepingFox(c, w, h, scene, wake);

    return;
  }

  lightGarden(c, w, h, scene);

  if (sidebar && scene.guardian) {
    paintValley(c, t, drift, light);
    watchPetal(c, scene, rare, scene.guardian);
  }

  if (feed) return;

  if (wide) hangingLantern(c, w, h, t);
  paintPond(c, w, h, t, wide, sidebar, rare, wind.age, wind.strength);
  paintBough(c, w, h, t, breeze, sidebar);
  c.strokeStyle = "#715167";

  for (let i = 0; i < 12; i++) {
    const x = w * (sidebar ? 0.18 : wide ? 0.21 : 0.28) + i * 2;
    const y = h * (sidebar ? 0.667 : wide ? 0.76 : 0.727);
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(
      x,
      y - 10,
      x + (i - 5) * 2 + sin(t * 1.6 + i * 0.25) * 3 + wind.gust(0, 3.8) * 7,
      y - 15 - 9 * sin(i * 7),
    );
    c.stroke();
  }

  for (let i = 0; i < (light ? 4 : 9); i++) {
    const x = (0.5 + 0.39 * sin(i * 23 + t * 0.23)) * w + drift * 9;
    const y = (0.51 + 0.21 * sin(i * 5 + t * 0.34)) * h;

    const brightness = Math.min(
      1,
      wake * (0.5 + 0.5 * sin(t * 1.6 + i * 7)) ** 3,
    );

    glow(c, x, y, 18, "#ffc065", brightness * 0.7);
    glow(c, x, y, 5, "#fff9c1", brightness);
  }

  c.save();
  fall(c, w, h, scene, wake);
  c.restore();

  if (!rare) return;

  if (!sidebar && t % 49 < 1) {
    const s = t % 49;
    c.globalAlpha = depth * sin(PI * s);
    c.strokeStyle = "#fff6ec";
    c.beginPath();
    c.moveTo(w * (0.72 - 0.3 * s), h * (0.04 + s * 0.18));
    c.lineTo(w * (0.78 - 0.3 * s), h * (0.004 + s * 0.18));
    c.stroke();
  }
}

function lightGarden(
  c: Brush,
  w: number,
  h: number,
  { time: t, drift, wide, slot }: Scene,
) {
  const sidebar = slot === "navigation";
  const calm = slot === "feed";
  const localTime = calm ? t * 0.2 : t;
  const pulse = 0.5 + 0.3 * sin(localTime * 0.9) + 0.15 * cos(localTime * 2.7);
  const moonX = wide ? 0.328 : 0.506;
  const moonY = wide ? 0.18 : 0.089;

  if (!sidebar) {
    const cloud = 0.25 * sin(t * 0.113);

    for (let i = 0; i < 5; i++) {
      glow(
        c,
        w * (moonX + cloud + 0.052 * (i - 2)),
        h * (moonY + 0.018 + sin(i * 4) * 0.012),
        w * 0.112,
        "#534978",
        0.26,
        0.12 + 0.04 * cos(i),
      );
    }
  }

  const floors = sidebar
    ? [0.312]
    : wide
      ? [0.19, 0.244, 0.31, 0.369]
      : [0.358, 0.392, 0.423];

  const tower = sidebar ? 0.86 : wide ? 0.795 : 0.74;

  for (const [index, y] of floors.entries()) {
    const shimmer = 0.48 + 0.26 * sin(localTime * 0.82 + index * 4.5);
    glow(
      c,
      tower * w,
      h * y,
      w * (wide ? 0.041 : 0.044),
      "#ffac62",
      shimmer,
      0.29,
    );
  }

  if (!sidebar)
    glow(
      c,
      w * moonX,
      h * moonY,
      w * 0.13,
      "#ffe8df",
      0.12 + (calm ? 0.05 : 0.27) * pulse,
    );
  glow(
    c,
    w * (sidebar ? 0.16 : wide ? 0.131 : 0.337),
    h * (sidebar ? 0.467 : wide ? 0.57 : 0.545),
    w * 0.14,
    "#ff9b48",
    0.17 + (calm ? 0.05 : 0.62) * pulse,
  );
  glow(
    c,
    w * (0.52 + 0.22 * sin(t * 0.097)) + drift * 4,
    h * 0.366,
    w * 0.36,
    "#aea5ee",
    0.21,
    0.145,
  );
  glow(
    c,
    w * (0.6 + 0.24 * sin(t * 0.065)),
    h * 0.209,
    w * 0.32,
    "#dac7f6",
    0.12,
    0.095,
  );
}

function fall(
  c: Brush,
  w: number,
  h: number,
  { time: t, settings, wide, drift, light }: Scene,
  wake: number,
) {
  const wind = windAt(t);
  const depth = settings.intensity / 100;

  const sweep = wind.gust(0.8, 5);

  const count = Math.round(
    settings.petals * ((light ? 0.55 : 1) * (wide ? 1 : 0.72)),
  );

  for (let i = 0; i < count; i++) {
    const released = i % 3 === 2;
    const distant = i % 3 === 1;
    const flight = distant ? 13 : 7;

    if (released && !wind.strength) continue;

    const phase = released
      ? (wind.age - 0.8) / (6.2 + sin(i))
      : (i * 0.618 + t / (flight + 2.5 * sin(i))) % 1;

    if (phase < 0 || phase > 1) continue;
    const a = i * 3.1 + t * 0.96;
    const side = (i * 0.457) % 1;

    const x =
      side * w +
      32 * sin(a * 0.86) +
      sweep * (16 + 12 * phase) +
      drift * 11 +
      phase * (released ? 90 * wind.strength : 31);

    const y = h * (0.1 + 0.78 * phase) + 5 * sin(a);
    c.globalAlpha = Math.min(
      1,
      Math.sqrt(depth) *
        (distant ? 0.55 : 1) *
        wake *
        Math.min(1, phase * 9, (1 - phase) * 9),
    );
    c.fillStyle = i % 2 ? "#ff92b2" : "#ffcede";
    petal(c, x, y, a, distant ? 4 + (i % 4) : 7 + (i % 7));
  }
}

function hangingLantern(c: Brush, w: number, h: number, t: number) {
  const swing = 0.045 * sin(t * 1.35) + windAt(t).gust(1.2, 4.2) * 0.17;
  c.save();
  c.translate(w * 0.89, 0);
  c.rotate(swing);
  c.fillStyle = "#40192b";
  c.fillRect(-1, 0, 2, h * 0.2);
  c.translate(0, h * 0.2);
  glow(c, 0, 0, 86, "#ff974f", 0.52 + 0.08 * sin(t * 3));
  c.fillStyle = "#391629";
  c.fillRect(-14, -29, 28, 58);
  const paper = c.createRadialGradient(0, 0, 2, 0, 0, 27);
  paper.addColorStop(0, "#fff4bc");
  paper.addColorStop(0.6, "#ffaf62");
  paper.addColorStop(1, "#b33239");
  c.fillStyle = paper;
  c.beginPath();
  c.ellipse(0, 0, 23, 26, 0, 0, 2 * PI);
  c.fill();
  c.strokeStyle = "#87253988";

  for (let i = -3; i <= 3; i++) {
    const extent = 23 * Math.sqrt(1 - ((i * 7) / 26) ** 2);
    c.beginPath();
    c.moveTo(-extent, i * 7);
    c.quadraticCurveTo(0, i * 6, extent, i * 7);
    c.stroke();
  }

  c.rotate(swing * 0.6);
  c.fillStyle = "#c53940";
  c.fillRect(-1, 29, 2, 10);
  c.fillRect(-3, 39, 6, 14);
  c.restore();
}

function watchPetal(
  c: Brush,
  { time: t, settings, drift, rest = 0 }: Scene,
  rare: boolean,
  guardian: Guardian,
) {
  const sleep = rest > 0.25;
  const visit = (t % 47) / 9;
  const friend = rare && visit < 1 && !sleep;

  if (friend) {
    const x = 355 + 105 * (2 * visit - 1) ** 2 + 15 * sin(t * 2);
    const y = 461 - 95 * cos(visit * PI) + 8 * sin(t * 3);
    const power = sin(visit * PI);
    glow(c, x, y, 36, "#ffab40", power * 0.82);
    glow(c, x, y, 8, "#fff8a2", power);
  }

  const phase = (t % 16) / 7;
  const follows = phase < 1 && !friend && !sleep && settings.petals > 0;
  const arc = sin(phase * PI);

  const tracking = friend
    ? (2 * visit - 1) * sin(PI * visit)
    : follows
      ? (2 * phase - 1) * arc * 2
      : drift * 0.22;

  paintGuardian(
    c,
    guardian,
    t,
    rest,
    tracking,
    windAt(t).gust(1.3, 4.7),
    settings.intensity / 100,
  );

  if (follows) {
    c.save();
    c.globalAlpha *= Math.min(1, arc * 5);
    c.fillStyle = "#ffadc5";
    petal(c, 342 + 62 * arc + sin(t * 2) * 16, 147 + phase * 670, t * 1.6, 10);
    c.restore();
  }
}

function sleepingFox(
  c: Brush,
  w: number,
  h: number,
  scene: Scene,
  wake: number,
) {
  const { time: t, drift, settings } = scene;
  const breath = 0.5 + 0.5 * sin(t * 1.65);
  glow(
    c,
    w * 0.15,
    h * 0.536,
    78,
    "#ff9b48",
    0.31 + 0.17 * sin(t * 2.7) + 0.13 * cos(t * 0.9),
  );
  glow(c, w * 0.63, h * 0.57, 98, "#ffdac1", 0.09 + 0.16 * breath, 0.44);
  const x = w * (0.34 + 0.064 * sin(t * 0.68)) + drift * 5;
  const y = h * (0.61 + 0.06 * cos(t * 0.96));
  const power = (0.5 + 0.5 * sin(t * 1.75)) ** 2;
  glow(c, x, y, 18, "#ffc066", power * 0.7);
  glow(c, x, y, 5, "#fff9c1", power);

  for (let i = 0; i < 12; i++) {
    const flicker = sin(t * 1.7 + i * 14);
    c.fillStyle = i % 2 ? "#ffca9255" : "#ffdfb38c";
    c.fillRect(
      46 + sin(i * 4) * 31 + i * 5 + 4 * flicker,
      h * 0.85 + i * 3,
      11 + 9 * flicker,
      1.3,
    );
  }

  const gust = windAt(t).gust(0.8, 5);

  for (let i = 0; i < Math.ceil(settings.petals * 0.18); i++) {
    const phase = (i * 0.618 + t / (8 + sin(i) * 2)) % 1;
    const px = w * ((i * 0.273) % 1) + 18 * sin(t + i) + gust * 34;
    c.globalAlpha =
      (settings.intensity / 100) * Math.min(1, sin(phase * PI) * wake);
    c.fillStyle = i % 2 ? "#ff98ba" : "#ffc1cd";
    petal(c, px, h * (phase * 0.77 + 0.17), i + t, 4 + (i % 4));
  }
}
