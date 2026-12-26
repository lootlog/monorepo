const { sin, PI } = Math;

export function paintValley(
  c: CanvasRenderingContext2D,
  t: number,
  drift: number,
  light: boolean,
) {
  c.save();
  const intensity = c.globalAlpha;
  c.strokeStyle = "#c9d7ff";
  c.lineCap = "round";

  for (const [x, y, height, width] of [
    [406, 395, 61, 9],
    [451, 470, 72, 16],
    [353, 620, 48, 14],
    [302, 887, 37, 44],
  ] as const) {
    for (let i = 0; i < (light ? 4 : 9); i++) {
      const u = (t * 0.86 + i * 0.382) % 1;
      const column = x + width * sin(i * 24.4);
      const top = y + u * u * height;
      c.globalAlpha = intensity * sin(u * PI) * 0.28;
      c.lineWidth = 1 + (i % 3);
      c.beginPath();
      c.moveTo(column, top);
      c.lineTo(column - 1.6, top + 3 + u * 12);
      c.stroke();
    }
  }

  for (let i = 0; i < 3; i++) {
    const x = 281 + sin(t * 0.14 + i * 2.7) * 123 + drift * 6;
    const y = 405 + i * 66 + 12 * sin(t * 0.35 + i);
    c.save();
    c.translate(x, y);
    c.scale(1, 0.165);
    const haze = c.createRadialGradient(0, 0, 0, 0, 0, 145);
    haze.addColorStop(0, "#c0bbf9");
    haze.addColorStop(1, "#b2b1ff00");
    c.globalAlpha = intensity * 0.21;
    c.fillStyle = haze;
    c.fillRect(-145, -145, 290, 290);
    c.restore();
  }

  c.restore();
}
