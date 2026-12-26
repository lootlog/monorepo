import { ripple } from "./pond";
import type { Scene } from "./paint";

export function paintRain(
  c: CanvasRenderingContext2D,
  w: number,
  h: number,
  { time, light, slot, settings }: Scene,
  gust: number,
) {
  if (slot === "feed" || !settings.animated || settings.rain !== true) return;

  const sidebar = slot === "navigation";
  const count = Math.round((light ? 22 : 52) * (w / 1380 + h / 900));
  const slope = 0.075 + 0.035 * Math.sin(time * 0.63) + 0.17 * gust;
  const intensity = c.globalAlpha;
  c.save();
  c.lineCap = "round";
  c.strokeStyle = "#d4e5ff";
  c.fillStyle = "#edf6ff";

  for (let i = 0; i < count; i++) {
    const near = i % 4 === 0;
    const flight = h / (near ? 790 : 570 + (i % 7) * 21);
    const cycle = time / (flight + 0.86) + i * 0.618;
    const age = (cycle % 1) * (flight + 0.86) - flight;
    const seed = i * 0.347 + Math.floor(cycle) * 0.713;
    const x = w * (seed % 1);
    const y = h * (0.77 + 0.17 * ((seed * 3.13) % 1));

    if (age >= 0) {
      if (!near || (sidebar && (w > h ? x > w * 0.39 : x < w * 0.48))) continue;
      c.globalAlpha = intensity * 0.65;
      ripple(c, x, y, age * 3.5, 24);
      continue;
    }

    const remaining = (-age / flight) * y;
    const length = near ? 23 : 14;
    const head = x - remaining * slope;
    c.globalAlpha = intensity * (near ? 0.38 : 0.21);
    c.lineWidth = near ? 1.6 : 1.1;
    c.beginPath();
    c.moveTo(head - length * slope, y - remaining - length);
    c.lineTo(head, y - remaining);
    c.stroke();

    if (near) {
      c.beginPath();
      c.arc(head, y - remaining, 1.65, 0, Math.PI * 2);
      c.fill();
    }
  }

  c.restore();
}
