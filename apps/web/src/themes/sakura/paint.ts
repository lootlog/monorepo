import type { SakuraSettings } from "@lootlog/schema/interactive-theme";
import { windAt } from "./weather";

type Scene = {
  time: number;
  idle: number;
  drift: number;
  settings: SakuraSettings;
  light: boolean;
  wide: boolean;
  slot: "feed" | "preview" | "navigation";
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

function fox(c: Brush, t: number, sleep: boolean, follow: number) {
  c.save();
  c.scale(512 / 888, 1024 / 1776);
  const flick = Math.sin(Math.min(1, (t % 13) / 0.45) * PI);

  if (flick > 0.01) {
    c.fillStyle = "#262039";
    c.beginPath();
    c.moveTo(376, 794);
    c.lineTo(392, 760);
    c.lineTo(410, 783);
    c.fill();
    c.fillStyle = "#ffd2bb";
    c.beginPath();
    c.moveTo(382, 804);
    c.quadraticCurveTo(384, 778, 392 - 11 * flick, 766 + 6 * flick);
    c.lineTo(418, 798);
    c.fill();
    c.fillStyle = "#986676";
    c.beginPath();
    c.moveTo(390, 794);
    c.lineTo(393 - 9 * flick, 774 + 6 * flick);
    c.lineTo(406, 798);
    c.fill();
  }

  const blink = Math.min(1, Math.sin(PI * Math.min(1, (t % 6.7) / 0.32)) * 2);
  c.beginPath();
  c.ellipse(455, 818, 12, 6, -0.18, 0, 2 * PI);
  c.fillStyle = "#211524";
  c.fill();
  c.fillStyle = "#ffd994";
  c.beginPath();
  c.arc(457 + follow * 3, 816 + follow * 2, 3, 0, 2 * PI);
  c.fill();

  if (sleep || blink > 0.01) {
    c.fillStyle = "#c7aec4";
    c.beginPath();
    c.ellipse(455, 817, 14, 9 * (sleep ? 1 : blink), -0.18, 0, 2 * PI);
    c.fill();
    c.strokeStyle = "#392638";
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(445, 820);
    c.quadraticCurveTo(456, 825, 467, 817);
    c.stroke();
  }

  c.restore();
}

function petal(c: Brush, x: number, y: number, angle: number, r: number) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(r, r * (0.5 + 0.32 * sin(angle * 1.7)));
  c.beginPath();
  c.moveTo(-1, 0);
  c.bezierCurveTo(-0.4, -1, 1, -1.2, 1, -0.2);
  c.lineTo(0.65, 0);
  c.quadraticCurveTo(1.3, 1, -1, 0);
  c.fill();
  c.restore();
}

function canopy(c: Brush, w: number, h: number, t: number, breeze: number) {
  c.save();
  c.translate(w * 0.08, h * 0.123);
  c.scale(w / 512, w / 512);
  c.rotate(0.012 * sin(t * 0.84) + 0.04 * breeze);
  c.lineWidth = 2;
  c.strokeStyle = "#501e35";
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(44, 23, 112, 11);
  c.stroke();

  for (let n = 0; n < 6; n++) {
    c.fillStyle = n % 2 ? "#f27899" : "#ffc0cc";

    for (let i = 0; i < 5; i++) {
      const a = i * PI * 0.4 + n;
      petal(
        c,
        42 + n * 13 + cos(a) * 4,
        13 + sin(n * 8) * 6 + sin(a) * 4,
        a,
        4,
      );
    }
  }

  c.restore();
}

function water(
  c: Brush,
  w: number,
  h: number,
  t: number,
  wide: boolean,
  speed: number,
) {
  c.fillStyle = "#ffd7a3";

  for (let i = 0; i < 25; i++) {
    const seed = i * 17.82;
    const y = h * (0.78 + (i % 13) * 0.015);

    const x =
      w * ((wide ? 0.33 : 0.64) + 0.086 * sin(seed) + 0.015 * cos(t + seed));

    c.save();
    c.globalAlpha *= 0.25 + 0.24 * sin(seed + t * 1.8);
    c.fillRect(
      x,
      y + sin(seed + t) * speed,
      w * 0.035 * (1 + sin(seed + t)),
      0.85,
    );
    c.restore();
  }
}

export function paintGarden(c: Brush, scene: Scene) {
  const { time: t, idle, drift, settings, light, wide, slot } = scene;
  const { width, height } = c.canvas;
  const sidebar = slot === "navigation";
  const feed = slot === "feed";
  const w = wide ? 1380 : 512;
  const h = (w * height) / width;
  const wind = windAt(t);
  const depth = settings.intensity / 100;
  const rare = settings.rare && idle >= 120;
  const wake = 1 + Math.min(0.4, Math.max(0, idle - 30) * 0.04);
  c.setTransform(width / w, 0, 0, height / h, 0, 0);
  c.clearRect(0, 0, w, h);
  c.globalAlpha = depth;

  if (sidebar) watchPetal(c, scene, rare);
  lightGarden(c, w, h, scene);

  if (feed) return;

  if (wide) hangingLantern(c, w, h, t);
  water(c, w, h, t, wide, 1 + wind.gust(2.5, 4) * 2);
  const breeze = wind.gust(0.4, 4.6);
  canopy(c, w, h, t, breeze);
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
    const brightness = (0.5 + 0.5 * sin(t * 1.6 + i * 7)) ** 3;
    glow(c, x, y, 10, "#ffc065", brightness * 0.58);
    glow(c, x, y, 3, "#fff9c1", brightness);
  }

  fall(c, w, h, scene, wake);

  if (!rare) return;
  const phase = (t % 23) / 3;

  if (phase < 1) {
    c.globalAlpha = (1 - phase) * depth;
    c.strokeStyle = "#ffcfcd";
    c.beginPath();
    c.ellipse(w * 0.62, h * 0.88, phase * 52, phase * 9, 0, 0, 2 * PI);
    c.stroke();
  }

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
  const pulse = 0.5 + 0.3 * sin(t * 0.9) + 0.15 * cos(t * 2.7);

  if (!sidebar)
    glow(
      c,
      w * (wide ? 0.328 : 0.506),
      h * (wide ? 0.18 : 0.089),
      w * 0.13,
      "#ffe8df",
      0.14 + pulse * 0.26,
    );
  glow(
    c,
    w * (sidebar ? 0.16 : wide ? 0.131 : 0.337),
    h * (sidebar ? 0.474 : wide ? 0.57 : 0.545),
    w * 0.14,
    "#ff9b48",
    0.18 + 0.45 * pulse,
  );
  glow(
    c,
    w * (sidebar ? 0.86 : wide ? 0.795 : 0.74),
    h * (sidebar ? 0.317 : wide ? 0.31 : 0.39),
    w * 0.07,
    "#ffb468",
    0.34 - 0.18 * sin(t * 1.1),
  );
  glow(
    c,
    w * (0.52 + 0.22 * sin(t * 0.097)) + drift * 4,
    h * 0.366,
    w * 0.36,
    "#aea5ee",
    0.17,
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

  const count = Math.round(
    settings.petals * (light ? 0.16 : wide ? 0.75 : 0.41),
  );

  for (let i = 0; i < count; i++) {
    const released = i % 4 === 3;

    if (released && !wind.strength) continue;

    const phase = released
      ? (wind.age - 0.8) / (6.2 + sin(i))
      : (i * 0.618 + t / (12 + 3 * sin(i))) % 1;

    if (phase < 0 || phase > 1) continue;
    const a = i * 3.1 + t * 0.96;
    const side = (i * 0.457) % 1;

    const x =
      side * w +
      22 * sin(a * 0.86) +
      drift * 11 +
      phase * (released ? 90 * wind.strength : 31);

    const y = h * (0.1 + 0.78 * phase) + 5 * sin(a);
    c.globalAlpha = Math.min(
      1,
      depth * wake * Math.min(1, phase * 9, (1 - phase) * 9),
    );
    c.fillStyle = i % 2 ? "#ff92b2" : "#ffcede";
    petal(c, x, y, a, 4 + (i % 6));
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
  { time: t, settings, drift }: Scene,
  rare: boolean,
) {
  const sleep = rare && t % 89 > 72;
  const phase = (t % 16) / 7;
  const follows = phase < 1 && !sleep && settings.petals > 0;
  const arc = sin(phase * PI);
  fox(c, t, sleep, follows ? phase * 2 - 1 : drift);

  if (follows) {
    c.save();
    c.globalAlpha *= Math.min(1, arc * 5);
    c.fillStyle = "#ffadc5";
    petal(c, 296 + 65 * arc + sin(t * 2) * 16, 147 + phase * 670, t * 1.6, 10);
    c.restore();
  }
}
