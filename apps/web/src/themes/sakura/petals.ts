import { windAt } from "./weather";

type Brush = CanvasRenderingContext2D;

const { sin, cos, PI } = Math;

export function petal(
  c: Brush,
  x: number,
  y: number,
  angle: number,
  r: number,
) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(r, r * (0.68 + 0.28 * sin(angle * 1.7)));
  c.beginPath();
  c.moveTo(-1, 0);
  c.bezierCurveTo(-0.4, -0.73, 0.65, -1.16, 1, -0.25);
  c.lineTo(0.65, 0);
  c.quadraticCurveTo(1.05, 1.15, -1, 0);
  c.fill();

  if (r >= 8) {
    c.fillStyle = "#fff2dfaa";
    c.beginPath();
    c.moveTo(-0.88, 0);
    c.quadraticCurveTo(0, -0.95, 0.85, -0.36);
    c.quadraticCurveTo(0.3, -0.64, -0.88, 0);
    c.fill();
  }

  c.restore();
}

const blossom = ["#f88ba6", "#ffb5c6", "#f4729a", "#dd5a84", "#ffced0"];

export function paintBough(
  c: Brush,
  w: number,
  h: number,
  t: number,
  breeze: number,
  sidebar: boolean,
) {
  c.save();
  c.translate(0, h * (sidebar ? 0.17 : 0.105));
  const size = sidebar ? 1 : w / 980;
  c.scale(size, size);
  c.rotate(0.027 * sin(t * 0.94) + 0.085 * breeze);
  c.lineCap = "round";
  c.strokeStyle = "#391b31";
  c.lineWidth = 7;
  c.beginPath();
  c.moveTo(-4, -8);
  c.quadraticCurveTo(60, 14, 103, 7);
  c.stroke();
  c.strokeStyle = "#a15266";
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(0, -10);
  c.quadraticCurveTo(59, 10, 101, 5);
  c.quadraticCurveTo(126, -2, 156, 13);
  c.moveTo(60, 8);
  c.quadraticCurveTo(87, 23, 130, 31);
  c.stroke();

  for (let n = 0; n < 11; n++) {
    const x = 35 + n * 12;

    const y =
      (n % 3 === 0 ? 0.26 * x : 7) +
      sin(n * 8) * 7 +
      sin(t * 1.7 + n * 0.28) * 2;

    const radius = 5 + 2 * cos(n * 9);

    for (const [i, color] of blossom.entries()) {
      const a = i * PI * 0.4 + n + sin(t + n) * 0.07;
      c.fillStyle = color;
      petal(c, x + cos(a) * radius, y + sin(a) * radius, a, radius);
    }

    c.fillStyle = "#ffddaa";
    c.beginPath();
    c.arc(x, y, 1.6, 0, 2 * PI);
    c.fill();
  }

  c.restore();
}

export function headingPetals(
  c: Brush,
  t: number,
  depth: number,
  count: number,
) {
  const { width, height } = c.canvas;
  c.setTransform(width / 420, 0, 0, height / 52, 0, 0);
  c.clearRect(0, 0, 420, 52);
  const gust = windAt(t).gust(0.8, 4);

  for (let i = 0; i < Math.min(7, Math.ceil(count / 9)); i++) {
    const p = (t / (3.8 + i * 0.42) + i * 0.618) % 1;
    c.globalAlpha = depth * sin(PI * p);
    c.fillStyle = i % 2 ? "#ff8baf" : "#ffbed4";
    petal(
      c,
      78 + i * 46 - 50 * p + sin(t + i) * 10 + gust * 23,
      8 + 46 * p,
      t * 1.6 + i,
      4 + (i % 3),
    );
  }
}
