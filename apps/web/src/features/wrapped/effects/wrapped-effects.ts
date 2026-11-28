import type { WrappedRarity } from "../wrapped-slide";
import type { WrappedStyle } from "@lootlog/schema/wrapped";
import {
  advanceParticle,
  createAmbientParticle,
  createBurst,
  paintParticle,
  pickCycled,
  randomBetween,
  type Particle,
} from "./wrapped-particles";
import {
  createStarSwarm,
  type CanvasMetrics,
  type CanvasPointer,
} from "./wrapped-star-swarm";

export type WrappedScene = {
  style: WrappedStyle;
  rarity: WrappedRarity;
  isFinale: boolean;
  hasReels: boolean;
};

type Dissolve = { startedAt: number; delays: number[] };

type Circle = { x: number; y: number; radius: number };

type Mote = {
  angle: number;
  orbit: number;
  speed: number;
  depth: number;
  color: string;
};

const RARITY_COLOR: Record<WrappedRarity, string> = {
  uniq: "#f2b632",
  hero: "#4aa3ff",
  leg: "#ff5a36",
};

const POINTER_IDLE_MS = 1500;

const MOTE_COLORS = ["#6ef3ff", "#b06bff", "#ffffff"];

const OPAQUE_STYLES = new Set<WrappedStyle>(["poster", "item", "casino"]);

const POINTER_VARIABLE_STYLES = new Set<WrappedStyle>([
  "poster",
  "item",
  "circle",
]);

const SHAKE_KEYFRAMES = [
  { transform: "none" },
  { transform: "translate(-.6cqw,.5cqw)" },
  { transform: "translate(.7cqw,-.4cqw)" },
  { transform: "translate(-.4cqw,.3cqw)" },
  { transform: "translate(.3cqw,-.2cqw)" },
  { transform: "none" },
];

const createMotes = (): Mote[] =>
  Array.from({ length: 110 }, (_, index) => ({
    angle: Math.random() * 6.28,
    orbit: 0.1 + Math.random() * 1.5,
    speed: 0.004 + Math.random() * 0.012,
    depth: Math.random() * 0.35,
    color: pickCycled(MOTE_COLORS, index),
  }));

export const createWrappedEffects = (
  stage: HTMLElement,
  canvas: HTMLCanvasElement,
) => {
  const context = canvas.getContext("2d");
  const swarm = createStarSwarm();
  const motes = createMotes();
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const metrics: CanvasMetrics = { width: 0, height: 0, unit: 1 };

  let particles: Particle[] = [];
  let pointer: CanvasPointer = null;
  let pointerMovedAt = 0;
  let scene: WrappedScene | null = null;
  let dissolve: Dissolve | null = null;
  let circle: Circle | null = null;
  let frame = 0;
  let isPaused = false;

  const found = new Map<string, HTMLElement | null>();

  const find = (selector: string) => {
    const known = found.get(selector);

    if (known !== undefined) return known;

    const element = stage.querySelector<HTMLElement>(selector);

    found.set(selector, element);

    return element;
  };

  const later = (delay: number, run: () => void) => {
    const timer = setTimeout(() => {
      timers.delete(timer);
      run();
    }, delay);

    timers.add(timer);
  };

  const placeOf = (element: HTMLElement) => {
    const box = element.getBoundingClientRect();
    const stageBox = stage.getBoundingClientRect();
    const scale = metrics.width / stageBox.width;

    return {
      left: (box.left - stageBox.left) * scale,
      top: (box.top - stageBox.top) * scale,
      width: box.width * scale,
      height: box.height * scale,
    };
  };

  const burst = (x: number, y: number, count: number) => {
    if (!scene) return;

    particles.push(
      ...createBurst({ style: scene.style, x, y, count, unit: metrics.unit }),
    );
  };

  const burstAt = (selector: string, count: number) => {
    const element = find(selector);

    if (!element) return;

    const place = placeOf(element);

    burst(place.left + place.width / 2, place.top + place.height / 2, count);
  };

  const shake = () => {
    stage.animate(SHAKE_KEYFRAMES, { duration: 320, easing: "linear" });
  };

  const measureCircle = () => {
    const element = scene?.style === "circle" ? find(".circ") : null;

    if (!element) {
      circle = null;

      return;
    }

    const place = placeOf(element);

    circle = {
      x: place.left + place.width / 2,
      y: place.top + place.height / 2,
      radius: place.width / 2,
    };
  };

  const resize = () => {
    const box = stage.getBoundingClientRect();
    const density = Math.min(2, window.devicePixelRatio || 1);

    metrics.width = Math.round(box.width * density);
    metrics.height = Math.round(box.height * density);
    metrics.unit = metrics.width / 100;
    canvas.width = metrics.width;
    canvas.height = metrics.height;
    measureCircle();
  };

  const tilt = (x: number, y: number) => {
    const element = find(".tilt");

    if (!element) return;

    element.style.setProperty("--ry", `${x * 11}deg`);
    element.style.setProperty("--rx", `${-y * 8}deg`);
    element.style.setProperty("--px", String(50 - x * 45));
    element.style.setProperty("--py", String(50 - y * 45));
  };

  const lean = (x: number, y: number) => {
    const section = find(".s");

    section?.style.setProperty("--mx", x.toFixed(3));
    section?.style.setProperty("--my", y.toFixed(3));
  };

  const openers: Record<WrappedStyle, (current: WrappedScene) => void> = {
    forge: () =>
      later(330, () => {
        const number = find(".num");

        if (!number) return;

        const place = placeOf(number);

        burst(place.left + place.width * 0.35, place.top + place.height, 70);
        shake();
      }),
    card: (current) => {
      if (current.rarity !== "leg") return;

      later(620, () => burst(metrics.width * 0.5, metrics.height * 0.32, 60));
    },
    poster: (current) =>
      later(480, () => burstAt(".num", current.isFinale ? 120 : 40)),
    item: (current) => {
      dissolve = {
        startedAt: performance.now(),
        delays: Array.from({ length: 144 }, () => randomBetween(0, 480)),
      };

      later(380, () => {
        burstAt(".slotbox", current.rarity === "leg" ? 80 : 34);

        if (current.rarity === "leg") shake();
      });
    },
    glass: (current) => {
      if (current.rarity === "leg") later(900, () => burstAt(".lead", 60));
    },
    casino: (current) => {
      if (!current.hasReels) return;

      later(1100 + stage.querySelectorAll(".reel").length * 280, () =>
        burstAt(".cab", 55),
      );
    },
    stars: () => {
      void swarm.gather(find("[data-stars]"), stage, () => metrics);

      particles.push(
        createAmbientParticle("streak", {
          x: metrics.width * randomBetween(0.7, 1),
          y: metrics.height * randomBetween(0, 0.15),
          vx: -2.4 * metrics.unit,
          vy: 1.2 * metrics.unit,
          life: 45,
          max: 45,
          size: 1.3 * metrics.unit,
          color: "#ffffff",
        }),
      );
    },
    circle: (current) => {
      measureCircle();
      later(720, () => burstAt(".circ", current.rarity === "leg" ? 110 : 70));
    },
  };

  const isPointerIdle = (time: number) =>
    time - pointerMovedAt > POINTER_IDLE_MS;

  const emit = (chance: number, create: () => Particle) => {
    if (Math.random() < chance) particles.push(create());
  };

  const paintMotes = (target: CanvasRenderingContext2D) => {
    if (!circle) return;

    target.globalCompositeOperation = "lighter";

    for (const mote of motes) {
      mote.angle += mote.speed;
      mote.orbit -= 0.0024;

      if (mote.orbit < 0.08) mote.orbit = randomBetween(1, 1.7);

      const size = metrics.unit * (0.25 + mote.depth);

      target.globalAlpha = Math.min(1, (mote.orbit - 0.08) * 2.5);
      target.fillStyle = mote.color;

      target.fillRect(
        circle.x + Math.cos(mote.angle) * mote.orbit * circle.radius - size / 2,
        circle.y + Math.sin(mote.angle) * mote.orbit * circle.radius - size / 2,
        size,
        size,
      );
    }
  };

  const ambient: Record<
    WrappedStyle,
    (
      target: CanvasRenderingContext2D,
      time: number,
      current: WrappedScene,
    ) => void
  > = {
    forge: () =>
      emit(0.55, () =>
        createAmbientParticle("dot", {
          x: randomBetween(0, metrics.width),
          y: metrics.height + metrics.unit,
          vx: randomBetween(-0.12, 0.12) * metrics.unit,
          vy: -randomBetween(0.25, 0.9) * metrics.unit,
          life: randomBetween(120, 260),
          max: 260,
          size: randomBetween(0.2, 0.6) * metrics.unit,
          color: `hsl(${randomBetween(18, 44)} 100% ${randomBetween(55, 70)}%)`,
        }),
      ),
    card: (_target, time) => {
      emit(0.06, () =>
        createAmbientParticle("star", {
          x: randomBetween(0, metrics.width),
          y: randomBetween(0, metrics.height),
          vx: 0,
          vy: 0,
          life: 70,
          max: 70,
          size: randomBetween(0.5, 1.3) * metrics.unit,
          color: "#ffffff",
        }),
      );

      if (isPointerIdle(time)) {
        tilt(Math.sin(time / 1400) * 0.55, Math.cos(time / 1900) * 0.4);
      }
    },
    poster: () => {},
    item: (_target, _time, current) =>
      emit(0.4, () =>
        createAmbientParticle("px", {
          x: randomBetween(0, metrics.width),
          y: randomBetween(metrics.height * 0.2, metrics.height),
          vx: 0,
          vy: -randomBetween(0.15, 0.5) * metrics.unit,
          life: randomBetween(40, 90),
          max: 90,
          size: metrics.unit,
          color: Math.random() < 0.7 ? RARITY_COLOR[current.rarity] : "#ffffff",
        }),
      ),
    glass: (_target, time) => {
      emit(0.3, () =>
        createAmbientParticle("dot", {
          x: randomBetween(0, metrics.width),
          y: randomBetween(metrics.height * 0.1, metrics.height * 0.6),
          vx: randomBetween(-0.05, 0.05) * metrics.unit,
          vy: randomBetween(0.03, 0.12) * metrics.unit,
          life: randomBetween(140, 240),
          max: 240,
          size: randomBetween(0.12, 0.3) * metrics.unit,
          color: "#ffe9b0",
        }),
      );

      const light =
        pointer && !isPointerIdle(time)
          ? pointer.ratio * 100
          : 50 + Math.sin(time / 2600) * 38;

      find(".rays")?.style.setProperty("--lx", `${light}%`);
    },
    casino: () => {},
    stars: (target, time) => swarm.paint(target, time, metrics, pointer),
    circle: (target, time) => {
      if (isPointerIdle(time)) {
        lean(Math.sin(time / 1700) * 0.6, Math.cos(time / 2300) * 0.5);
      }

      paintMotes(target);
    },
  };

  const paintDissolve = (
    target: CanvasRenderingContext2D,
    time: number,
    current: WrappedScene,
  ) => {
    if (!dissolve) return;

    const elapsed = time - dissolve.startedAt;

    if (elapsed > 520) {
      dissolve = null;

      return;
    }

    const cellWidth = metrics.width / 9;
    const cellHeight = metrics.height / 16;

    target.globalCompositeOperation = "source-over";

    for (const [index, delay] of dissolve.delays.entries()) {
      if (elapsed < delay) {
        target.fillStyle = index % 4 ? "#0e1512" : RARITY_COLOR[current.rarity];

        target.fillRect(
          (index % 9) * cellWidth,
          Math.floor(index / 9) * cellHeight,
          cellWidth + 1,
          cellHeight + 1,
        );
      }
    }
  };

  const paint = (time: number) => {
    frame = isPaused ? 0 : requestAnimationFrame(paint);

    if (!context) return;

    context.clearRect(0, 0, metrics.width, metrics.height);

    if (!scene) return;

    ambient[scene.style](context, time, scene);

    context.globalCompositeOperation = OPAQUE_STYLES.has(scene.style)
      ? "source-over"
      : "lighter";

    particles = particles.filter((particle) => particle.life > 0);

    for (const particle of particles) {
      advanceParticle(particle, metrics.unit);
      paintParticle(context, particle, metrics.unit);
    }

    context.globalAlpha = 1;
    paintDissolve(context, time, scene);
  };

  const clearTimers = () => {
    for (const timer of timers) clearTimeout(timer);

    timers.clear();
  };

  const observer = new ResizeObserver(resize);

  observer.observe(stage);
  resize();
  frame = requestAnimationFrame(paint);

  return {
    show: (next: WrappedScene) => {
      found.clear();
      clearTimers();
      swarm.stop();

      if (scene?.style !== next.style) particles = [];

      if (isPaused) context?.clearRect(0, 0, metrics.width, metrics.height);

      scene = next;
      dissolve = null;
      circle = null;
      openers[next.style](next);
    },
    movePointer: (clientX: number, clientY: number) => {
      if (!scene) return;

      const box = stage.getBoundingClientRect();
      const x = (clientX - box.left) / box.width;
      const y = (clientY - box.top) / box.height;

      pointerMovedAt = performance.now();
      pointer = { x: x * metrics.width, y: y * metrics.height, ratio: x };

      if (POINTER_VARIABLE_STYLES.has(scene.style)) lean(x * 2 - 1, y * 2 - 1);

      if (scene.style === "card") tilt(x * 2 - 1, y * 2 - 1);
    },
    releasePointer: () => {
      pointer = null;
    },
    setPaused: (paused: boolean) => {
      if (paused === isPaused) return;

      isPaused = paused;
      cancelAnimationFrame(frame);

      if (!paused) frame = requestAnimationFrame(paint);
    },
    destroy: () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      clearTimers();
      swarm.stop();
      context?.clearRect(0, 0, metrics.width, metrics.height);
    },
  };
};

export type WrappedEffects = ReturnType<typeof createWrappedEffects>;
