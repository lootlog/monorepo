import type { WrappedStyle } from "@lootlog/schema/wrapped";

type ParticleKind = "streak" | "dot" | "star" | "chip" | "px" | "rect";

export type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  life: number;
  max: number;
  size: number;
  rotation: number;
  spin: number;
  kind: ParticleKind;
  color: string;
};

export const randomBetween = (min: number, max: number) =>
  min + Math.random() * (max - min);

export const pickCycled = (values: readonly string[], index: number) =>
  values[index % values.length] ?? "#ffffff";

const BURST_KIND: Record<WrappedStyle, ParticleKind> = {
  forge: "streak",
  card: "rect",
  poster: "rect",
  item: "px",
  glass: "rect",
  casino: "chip",
  stars: "rect",
  circle: "streak",
};

const CONFETTI = ["#16121c", "#ffffff", "#ffd23f", "#2b3cff"];

const GLASS_HUES = ["8", "42", "212", "282", "172"];

const BURST_COLOR: Record<WrappedStyle, (index: number) => string> = {
  forge: () => `hsl(${randomBetween(22, 48)} 100% ${randomBetween(58, 78)}%)`,
  card: () => `hsl(${randomBetween(170, 330)} 100% 78%)`,
  poster: (index) => pickCycled(CONFETTI, index),
  item: (index) => pickCycled(["#f2b632", "#ffffff", "#7cfc8a"], index),
  glass: (index) => `hsl(${pickCycled(GLASS_HUES, index)} 95% 68%)`,
  casino: (index) =>
    pickCycled(["#b3202f", "#e9b949", "#16121c", "#fffaf0"], index),
  stars: (index) => pickCycled(CONFETTI, index),
  circle: (index) => pickCycled(["#6ef3ff", "#b06bff", "#ffffff"], index),
};

export const createBurst = ({
  style,
  x,
  y,
  count,
  unit,
}: {
  style: WrappedStyle;
  x: number;
  y: number;
  count: number;
  unit: number;
}): Particle[] => {
  const rises = style === "forge";

  return Array.from({ length: count }, (_, index) => {
    const angle = rises
      ? randomBetween(-Math.PI, 0)
      : randomBetween(0, Math.PI * 2);

    const speed = randomBetween(0.6, rises ? 3.2 : 2.2) * unit;

    return {
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - (rises ? 0 : unit),
      gravity: (rises ? 0.09 : 0.05) * unit,
      life: randomBetween(35, 75),
      max: 75,
      size: randomBetween(0.5, 1.6) * unit,
      rotation: randomBetween(0, 6),
      spin: randomBetween(-0.3, 0.3),
      kind: BURST_KIND[style],
      color: BURST_COLOR[style](index),
    };
  });
};

export const createAmbientParticle = (
  kind: ParticleKind,
  particle: Pick<
    Particle,
    "x" | "y" | "vx" | "vy" | "life" | "max" | "size"
  > & {
    color: string;
  },
): Particle => ({
  ...particle,
  kind,
  gravity: 0,
  rotation: 0,
  spin: 0,
});

type Painter = (
  context: CanvasRenderingContext2D,
  particle: Particle,
  unit: number,
) => void;

const paintStreak: Painter = (context, particle) => {
  context.lineWidth = particle.size * 0.35;
  context.beginPath();
  context.moveTo(particle.x, particle.y);

  context.lineTo(
    particle.x - particle.vx * 2.4,
    particle.y - particle.vy * 2.4,
  );

  context.stroke();
};

const paintDot: Painter = (context, particle) => {
  context.beginPath();
  context.arc(particle.x, particle.y, particle.size, 0, 7);
  context.fill();
};

const paintStar: Painter = (context, particle) => {
  context.beginPath();

  for (let point = 0; point < 8; point += 1) {
    const radius = point % 2 ? particle.size * 0.25 : particle.size * 1.4;
    const angle = (point * Math.PI) / 4;

    context.lineTo(
      particle.x + Math.cos(angle) * radius,
      particle.y + Math.sin(angle) * radius,
    );
  }

  context.fill();
};

const paintChip: Painter = (context, particle) => {
  context.beginPath();
  context.arc(particle.x, particle.y, particle.size * 1.3, 0, 7);
  context.fill();
  context.strokeStyle = particle.color === "#fffaf0" ? "#b3202f" : "#fffaf0";
  context.lineWidth = particle.size * 0.3;
  context.setLineDash([particle.size * 0.5, particle.size * 0.5]);
  context.beginPath();
  context.arc(particle.x, particle.y, particle.size * 0.8, 0, 7);
  context.stroke();
  context.setLineDash([]);
};

const paintPixel: Painter = (context, particle, unit) => {
  const grid = unit * 1.2;

  context.fillRect(
    Math.round(particle.x / grid) * grid,
    Math.round(particle.y / grid) * grid,
    grid,
    grid,
  );
};

const paintRect: Painter = (context, particle) => {
  context.save();
  context.translate(particle.x, particle.y);
  context.rotate(particle.rotation);

  context.fillRect(
    -particle.size,
    -particle.size * 0.6,
    particle.size * 2,
    particle.size * 1.2 * Math.abs(Math.cos(particle.rotation * 2)),
  );

  context.restore();
};

const PAINTERS: Record<ParticleKind, Painter> = {
  streak: paintStreak,
  dot: paintDot,
  star: paintStar,
  chip: paintChip,
  px: paintPixel,
  rect: paintRect,
};

export const advanceParticle = (particle: Particle, unit: number) => {
  particle.life -= 1;
  particle.vy += particle.gravity;

  particle.x +=
    particle.vx +
    (particle.kind === "dot"
      ? Math.sin((particle.life + particle.size) / 14) * 0.08 * unit
      : 0);

  particle.y += particle.vy;
  particle.rotation += particle.spin;
};

export const paintParticle: Painter = (context, particle, unit) => {
  context.globalAlpha =
    particle.kind === "star"
      ? Math.sin((Math.PI * particle.life) / particle.max)
      : Math.min(1, particle.life / (particle.max * 0.5));

  context.fillStyle = particle.color;
  context.strokeStyle = particle.color;
  PAINTERS[particle.kind](context, particle, unit);
};
