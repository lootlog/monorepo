import { clamp } from "es-toolkit";
import { hslToRgb, rgba, TAU, type Rgb, type Rng } from "./math";
import type { Box } from "./layers";
import { BoundsBuilder, posterizeAlpha, type PixelBounds } from "./pixel";
import { context2d, createCanvas } from "./silhouette";

export const ORTHO = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

export const DIAG = [
  [1, 1],
  [-1, -1],
  [1, -1],
  [-1, 1],
] as const;

export const LEAF_POSES: readonly (readonly (readonly [
  number,
  number,
  number,
])[])[] = [
  [
    [-1, 0, 0],
    [0, 0, 0],
    [1, 0, 1],
    [0, -1, 0],
  ],
  [
    [-1, -1, 0],
    [0, 0, 0],
    [1, 1, 1],
    [0, -1, 0],
  ],
  [
    [-1, 1, 0],
    [0, 0, 0],
    [1, -1, 1],
    [1, 0, 0],
  ],
];

export class LightPixels {
  private data = new Uint8ClampedArray(0);
  private ox = 0;
  private oy = 0;
  private width = 0;
  private height = 0;
  private readonly bounds = new BoundsBuilder();
  private image: ImageData | null = null;

  reset(ox: number, oy: number, width: number, height: number): void {
    this.clear();
    this.ox = ox;
    this.oy = oy;

    if (this.width !== width || this.height !== height) this.image = null;
    this.width = width;
    this.height = height;

    if (this.data.length < width * height * 4)
      this.data = new Uint8ClampedArray(width * height * 4);
  }

  add(x: number, y: number, color: Rgb, alpha: number): void {
    const px = Math.round(x) - this.ox;
    const py = Math.round(y) - this.oy;

    if (px < 0 || py < 0 || px >= this.width || py >= this.height) return;
    const a = Math.round(Math.min(alpha, 1) * 1000) / 1000;
    const { data } = this;
    const i = (py * this.width + px) * 4;
    data[i] = (data[i] ?? 0) + color[0] * a;
    data[i + 1] = (data[i + 1] ?? 0) + color[1] * a;
    data[i + 2] = (data[i + 2] ?? 0) + color[2] * a;
    data[i + 3] = (data[i + 3] ?? 0) + 255 * a;

    this.bounds.include(px, py);
  }

  get empty(): boolean {
    return this.bounds.left > this.bounds.right;
  }

  paint(ctx: CanvasRenderingContext2D): PixelBounds | null {
    const bounds = this.bounds.result();

    if (!bounds) return null;
    const { left, top, right, bottom } = bounds;
    this.image ??= new ImageData(
      this.data.subarray(0, this.width * this.height * 4),
      this.width,
      this.height,
    );
    this.blend();
    ctx.putImageData(
      this.image,
      0,
      0,
      left,
      top,
      right - left + 1,
      bottom - top + 1,
    );
    this.clear();

    return bounds;
  }

  includeIn(coverage: PixelCoverage): void {
    if (this.empty) return;
    const { left, top, right, bottom } = this.bounds;
    coverage.include(left, top);
    coverage.include(right, bottom);
  }

  addInto(
    target: Uint8ClampedArray,
    width: number,
    left: number,
    top: number,
  ): void {
    this.blend(target, width, left, top);
    this.clear();
  }

  private blend(
    background?: Uint8ClampedArray,
    stride = this.width,
    offsetX = 0,
    offsetY = 0,
  ): void {
    const { data, width } = this;
    const target = background ?? data;
    const { left, top, right, bottom } = this.bounds;

    for (let y = top; y <= bottom; y++) {
      for (let x = left; x <= right; x++) {
        const i = (y * width + x) * 4;
        const sa = data[i + 3] ?? 0;

        if (sa === 0) continue;
        const out = ((y - offsetY) * stride + x - offsetX) * 4;
        const da = background?.[out + 3] ?? 0;
        const alpha = Math.min(255, sa + da);

        for (let c = 0; c < 3; c++) {
          const premultiplied = Math.min(
            255,
            (data[i + c] ?? 0) + ((target[out + c] ?? 0) * da) / 255,
          );

          target[out + c] = (premultiplied * 255) / alpha;
        }

        target[out + 3] = alpha;
      }
    }
  }

  private clear(): void {
    if (this.empty) return;
    const { left, top, right, bottom } = this.bounds;

    for (let y = top; y <= bottom; y++)
      this.data.fill(
        0,
        (y * this.width + left) * 4,
        (y * this.width + right + 1) * 4,
      );
    this.bounds.reset();
  }
}

const lightPixels = new WeakMap<CanvasRenderingContext2D, LightPixels>();

const ALPHA_LEVELS = 4;

const COLOR_LEVELS = 7;

export class PixelCoverage extends BoundsBuilder {
  private box!: Box;

  begin(box: Box): void {
    this.box = box;
    this.reset();
  }

  coverLayer(): void {
    this.include(0, 0);
    this.include(this.box.w - 1, this.box.h - 1);
  }

  includeRect(x: number, y: number, w: number, h: number): void {
    const box = this.box;
    const left = Math.max(0, Math.floor(x) - box.ox);
    const top = Math.max(0, Math.floor(y) - box.oy);
    const right = Math.min(box.w - 1, Math.ceil(x + w) - box.ox - 1);
    const bottom = Math.min(box.h - 1, Math.ceil(y + h) - box.oy - 1);

    if (left > right || top > bottom) return;
    this.include(left, top);
    this.include(right, bottom);
  }

  finishSoft(
    ctx: CanvasRenderingContext2D,
    light?: LightPixels,
  ): PixelBounds | null {
    light?.includeIn(this);
    const { left, top, right, bottom } = this;

    if (left > right) return null;
    const width = right - left + 1;
    const height = bottom - top + 1;
    const image = ctx.getImageData(left, top, width, height);
    light?.addInto(image.data, width, left, top);

    const bounds = posterizeAlpha(
      image.data,
      width,
      height,
      ALPHA_LEVELS,
      0.07,
      this.box.ox + left,
      this.box.oy + top,
      COLOR_LEVELS,
    );

    if (!bounds) return null;
    ctx.putImageData(image, left, top);

    return {
      left: left + bounds.left,
      top: top + bounds.top,
      right: left + bounds.right,
      bottom: top + bounds.bottom,
    };
  }
}

const coverage = new WeakMap<CanvasRenderingContext2D, PixelCoverage>();

export function bindPixels(
  lit: CanvasRenderingContext2D,
  dim: CanvasRenderingContext2D,
  light: LightPixels,
  litBounds: PixelCoverage,
  dimBounds: PixelCoverage,
): void {
  lightPixels.set(lit, light);
  coverage.set(lit, litBounds);
  coverage.set(dim, dimBounds);
}

export function coverRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
): void {
  coverage.get(ctx)?.includeRect(x, y, width, height);
}

export function pixelRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
): void {
  coverRect(ctx, x, y, width, height);
  ctx.fillRect(x, y, width, height);
}

export function sprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rows: readonly string[],
  colors: Record<string, Rgb>,
  alpha: number,
): void {
  const left = Math.round(x - (rows[0]?.length ?? 0) / 2);
  const top = Math.round(y - rows.length / 2);

  for (const [dy, row] of rows.entries()) {
    for (let dx = 0; dx < row.length; dx++) {
      const color = colors[row.charAt(dx)];

      if (color) plot(ctx, left + dx, top + dy, color, alpha);
    }
  }
}

export function spritePose(
  rows: readonly string[],
  colors: Record<string, Rgb>,
) {
  let image: HTMLCanvasElement | undefined;

  return (ctx: CanvasRenderingContext2D, x: number, bottom: number) => {
    if (!image) {
      const width = rows[0]?.length ?? 0;
      image = createCanvas(width, rows.length);
      sprite(context2d(image), width / 2, rows.length / 2, rows, colors, 1);
    }

    const left = x - Math.floor(image.width / 2);
    const top = bottom - image.height;
    coverRect(ctx, left, top, image.width, image.height);
    ctx.drawImage(image, left, top);
  };
}

export function plot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: Rgb,
  alpha: number,
): void {
  if (alpha <= 0.02) return;
  const light = lightPixels.get(ctx);

  if (light) {
    light.add(x, y, color, alpha);

    return;
  }

  ctx.fillStyle = rgba(color, alpha);
  pixelRect(ctx, Math.round(x), Math.round(y), 1, 1);
}

export function hot(color: Rgb): Rgb {
  return [
    Math.round(color[0] + (255 - color[0]) * 0.65),
    Math.round(color[1] + (255 - color[1]) * 0.65),
    Math.round(color[2] + (255 - color[2]) * 0.65),
  ];
}

export function pixelPlus(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  core: Rgb,
  color: Rgb,
  alpha: number,
  full: boolean,
): void {
  plot(ctx, x, y, core, alpha);

  for (const [dx, dy] of ORTHO) plot(ctx, x + dx, y + dy, color, alpha * 0.7);

  if (full)
    for (const [dx, dy] of DIAG) plot(ctx, x + dx, y + dy, color, alpha * 0.3);
}

export function pixelGlint(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  arm: number,
  core: Rgb,
  color: Rgb,
  alpha: number,
): void {
  if (arm < 0 || alpha <= 0.02) return;
  plot(ctx, x, y, core, alpha);

  for (let i = 1; i <= arm; i++) {
    const a = alpha * (1 - (i - 1) / (arm + 1));

    for (const [dx, dy] of ORTHO)
      plot(ctx, x + dx * i, y + dy * i, i === 1 ? core : color, a);
  }

  if (arm >= 2)
    for (const [dx, dy] of DIAG) plot(ctx, x + dx, y + dy, color, alpha * 0.45);
}

export function pixelLine(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: Rgb,
  a0: number,
  a1: number,
): void {
  const steps = Math.max(
    1,
    Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))),
  );

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    plot(
      ctx,
      x0 + (x1 - x0) * t,
      y0 + (y1 - y0) * t,
      color,
      a0 + (a1 - a0) * t,
    );
  }
}

export function pixelEllipse(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: Rgb | null,
  alpha: number,
  hue: number,
  step: number,
): void {
  if (alpha <= 0.02 || rx < 1) return;
  const count = Math.max(8, Math.round((TAU * Math.max(rx, ry)) / step));

  for (let i = 0; i < count; i++) {
    const ang = (i / count) * TAU;
    plot(
      ctx,
      cx + Math.cos(ang) * rx,
      cy + Math.sin(ang) * ry,
      color ?? hslToRgb(((ang + hue) / TAU) * 360, 1, 0.62),
      alpha,
    );
  }
}

export function pixelArc(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: Rgb,
  alpha: number,
  front: boolean,
): void {
  if (alpha <= 0.02 || rx < 1) return;
  const count = Math.max(8, Math.round(TAU * Math.max(rx, ry)));

  for (let i = 0; i < count; i++) {
    const ang = (i / count) * TAU;

    if (Math.sin(ang) >= 0 !== front) continue;
    plot(ctx, cx + Math.cos(ang) * rx, cy + Math.sin(ang) * ry, color, alpha);
  }
}

export function pixelDisc(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
): void {
  for (let dy = -r; dy <= r; dy++) {
    const half = Math.round(Math.sqrt(Math.max(0, r * r - dy * dy)));
    pixelRect(ctx, cx - half, cy + dy, half * 2 + 1, 1);
  }
}

const dotTextures = new Map<string, HTMLCanvasElement>();

const DOT_SIZE = 64;

export function drawDot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  diameter: number,
  color: Rgb,
  alpha: number,
): void {
  if (alpha <= 0.01 || diameter <= 0.2) return;
  const key = color.join(",");
  let texture = dotTextures.get(key);

  if (!texture) {
    texture = createCanvas(DOT_SIZE, DOT_SIZE);
    const tctx = context2d(texture, { willReadFrequently: true });
    const half = DOT_SIZE / 2;
    const gradient = tctx.createRadialGradient(half, half, 0, half, half, half);
    gradient.addColorStop(0, rgba(hot(color), 1));
    gradient.addColorStop(0.25, rgba(color, 0.85));
    gradient.addColorStop(0.6, rgba(color, 0.3));
    gradient.addColorStop(1, rgba(color, 0));
    tctx.fillStyle = gradient;
    tctx.fillRect(0, 0, DOT_SIZE, DOT_SIZE);
    dotTextures.set(key, texture);
  }

  const previous = ctx.globalAlpha;
  ctx.globalAlpha = previous * clamp(alpha, 0, 1);
  coverRect(ctx, x - diameter / 2, y - diameter / 2, diameter, diameter);
  ctx.drawImage(
    texture,
    x - diameter / 2,
    y - diameter / 2,
    diameter,
    diameter,
  );
  ctx.globalAlpha = previous;
}

export function softEllipse(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  color: Rgb,
  alpha: number,
): void {
  if (alpha <= 0.01) return;
  coverRect(ctx, x - rx, y - ry, 2 * rx, 2 * ry);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  gradient.addColorStop(0, rgba(color, alpha));
  gradient.addColorStop(0.55, rgba(color, alpha * 0.45));
  gradient.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, TAU);
  ctx.fill();
  ctx.restore();
}

export const RUNES: readonly (readonly (readonly [number, number])[])[] = [
  [
    [0, -1],
    [0, 0],
    [0, 1],
    [-1, -1],
    [1, -1],
  ],
  [
    [-1, -1],
    [0, 0],
    [1, 1],
    [1, -1],
    [-1, 1],
  ],
  [
    [0, -1],
    [0, 0],
    [0, 1],
    [1, 0],
  ],
  [
    [-1, 1],
    [0, 0],
    [1, 1],
    [0, -1],
  ],
  [
    [-1, -1],
    [-1, 0],
    [-1, 1],
    [0, 0],
    [1, -1],
  ],
  [
    [0, -1],
    [0, 0],
    [0, 1],
    [-1, 1],
    [1, 1],
  ],
];

export function drawRunes(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  turn: number,
  color: Rgb,
  alpha: number,
): void {
  const count = 8;

  for (let i = 0; i < count; i++) {
    const angle = turn + (i / count) * TAU;
    const x = Math.round(cx + Math.cos(angle) * rx);
    const y = Math.round(cy + Math.sin(angle) * ry);
    const glyph = RUNES[i % RUNES.length] ?? [];
    const lit = (Math.floor(turn * 10) + i) % count < 3;

    for (const [dx, dy] of glyph)
      plot(ctx, x + dx, y + dy, color, alpha * (lit ? 1 : 0.5));
  }
}

export function jagged(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  rng: Rng,
): number[] {
  let points = [ax, ay, bx, by];
  let spread = Math.hypot(bx - ax, by - ay) * 0.28;

  for (let depth = 0; depth < 4; depth++) {
    const next: number[] = [];

    for (let i = 0; i < points.length - 2; i += 2) {
      const x1 = points[i] ?? 0;
      const y1 = points[i + 1] ?? 0;
      const x2 = points[i + 2] ?? 0;
      const y2 = points[i + 3] ?? 0;
      const len = Math.hypot(x2 - x1, y2 - y1) || 1;
      const offset = (rng() - 0.5) * spread;
      next.push(
        x1,
        y1,
        (x1 + x2) / 2 + (-(y2 - y1) / len) * offset,
        (y1 + y2) / 2 + ((x2 - x1) / len) * offset,
      );
    }

    next.push(bx, by);
    points = next;
    spread *= 0.55;
  }

  return points;
}
