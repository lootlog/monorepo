type Brush = CanvasRenderingContext2D;

const { sin, cos, PI } = Math;

export function ripple(
  c: Brush,
  x: number,
  y: number,
  age: number,
  radius: number,
) {
  if (age < 0 || age > 3) return;
  c.save();
  c.translate(x, y);
  c.lineWidth = 1.35;
  c.strokeStyle = "#ffe0bf";
  const intensity = c.globalAlpha;

  for (let ring = 0; ring < 3; ring++) {
    const progress = (age - ring * 0.34) / 2.3;

    if (progress <= 0 || progress >= 1) continue;
    const r = radius * Math.sqrt(progress);
    c.globalAlpha = intensity * 0.65 * (1 - progress) ** 2;
    c.beginPath();
    c.ellipse(0, 0, r, r * 0.17, 0, 0.15, PI * 1.76);
    c.stroke();
  }

  c.restore();
}

function koi(
  c: Brush,
  t: number,
  width: number,
  height: number,
  wide: boolean,
) {
  const phase = (t % 53) / 14;

  if (phase >= 1) return;
  const sway = t * 4.4;
  const turn = sin(phase * PI * 2);
  c.save();
  c.globalAlpha *= Math.min(1, phase * 7, (1 - phase) * 6) * 0.82;
  c.translate(
    width * (0.14 + phase * 0.73),
    height * ((wide ? 0.86 : 0.82) + 0.044 * turn),
  );
  c.scale(wide ? 1 : 0.67, wide ? 0.62 : 0.42);
  c.rotate(0.38 * cos(phase * PI * 2) + 0.05 * sin(sway));
  const tail = 12 * sin(sway - 1);
  c.fillStyle = "#ffead0a6";
  c.beginPath();
  c.moveTo(-26, 0);
  c.quadraticCurveTo(-40, tail - 9, -57, tail - 10);
  c.lineTo(-49, tail);
  c.lineTo(-58, tail + 8);
  c.quadraticCurveTo(-40, tail + 9, -26, 0);
  c.fill();

  for (const sign of [-1, 1]) {
    c.beginPath();
    c.ellipse(
      8,
      sign * 12,
      11,
      5,
      sign * (-0.55 + 0.25 * sin(sway)),
      0,
      2 * PI,
    );
    c.fill();
  }

  const ivory = c.createLinearGradient(0, -12, 0, 12);
  ivory.addColorStop(0, "#c0abaf");
  ivory.addColorStop(0.42, "#fff5df");
  ivory.addColorStop(1, "#866787");
  c.fillStyle = ivory;
  c.beginPath();
  c.moveTo(-40, tail * 0.72);
  c.bezierCurveTo(-24, tail * 0.27 - 3, 1, -17, 24, -10);
  c.bezierCurveTo(44, -5, 40, 9, 20, 11);
  c.bezierCurveTo(-5, 15, -18, tail * 0.35 + 4, -40, tail * 0.72 + 3);
  c.fill();
  c.clip();
  c.fillStyle = "#ec542f";

  for (const [x, y, r] of [
    [22, -3, 8],
    [6, 7, 9],
    [-8, -5, 6],
    [-20, 0, 4],
  ] as const) {
    c.beginPath();
    c.arc(x, y, r, 0, PI * 2);
    c.fill();
  }

  c.fillStyle = "#2a2034";

  for (const y of [-7, 7]) {
    c.beginPath();
    c.arc(29, y, 1.6, 0, PI * 2);
    c.fill();
  }

  c.restore();
}

export function paintPond(
  c: Brush,
  w: number,
  h: number,
  t: number,
  wide: boolean,
  sidebar: boolean,
  rare: boolean,
  age: number,
  strength: number,
) {
  if (rare && !sidebar) koi(c, t + 14, w, h, wide);
  const x = sidebar ? 0.68 : wide ? 0.36 : 0.61;
  const y = sidebar ? 0.9 : wide ? 0.85 : 0.81;

  if (strength) ripple(c, w * x, h * y, age - 2.5, wide ? 86 : 44);

  if (rare) ripple(c, w * (x + 0.11), h * (y + 0.042), t % 23, 52);

  const reflections = wide
    ? [0.13, 0.34, 0.77]
    : sidebar
      ? [0.64]
      : [0.34, 0.67, 0.84];

  for (const center of reflections) {
    for (let i = 0; i < 19; i++) {
      const phase = i * 7.7 + center * 12;
      const shimmer = sin(t * 1.9 + phase);
      const distance = i / 19;
      const px = w * (center + 0.045 * sin(phase) + 0.012 * cos(t + phase));

      const py =
        h * ((sidebar ? 0.785 : wide ? 0.735 : 0.72) + distance * 0.21);

      c.save();
      c.globalAlpha *= (0.32 + 0.29 * shimmer) * (1 - 0.44 * distance);
      c.fillStyle = i % 4 ? "#ffc386" : "#fff7dd";
      c.fillRect(
        px,
        py + sin(phase + t) * (1 + distance * 2),
        w * (0.024 + 0.019 * shimmer),
        1.2 + distance,
      );
      c.restore();
    }
  }
}
