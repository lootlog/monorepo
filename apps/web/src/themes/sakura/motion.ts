import type { SakuraSettings } from "@lootlog/schema/interactive-theme";
import { paintGarden } from "./paint";
import { windAt } from "./weather";

export type GardenSlot = "navigation" | "heading" | "feed" | "preview";

type Frame = (
  seconds: number,
  idle: number,
  pointer: number,
  dialog: boolean,
) => void;

const layers = new Set<Frame>();

function startClock() {
  const events = new AbortController();
  const { signal } = events;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");

  let elapsed = 0,
    idle = 0,
    pauseUntil = 0,
    previous = 0,
    request = 0,
    target = 0,
    pointer = 0;

  const tick = (now: number) => {
    request = requestAnimationFrame(tick);

    if (now < pauseUntil || now - previous < 1000 / 30 - 0.5) return;
    const dt = Math.min(0.1, (now - previous) / 1000);
    previous = now;
    elapsed += dt;
    idle += dt;
    pointer += (target - pointer) * (1 - Math.exp(-dt * 2));

    const dialog = Boolean(
      document.querySelector(
        '[role="dialog"],[role="alertdialog"],dialog[open]',
      ),
    );

    for (const draw of layers) draw(elapsed, idle, pointer, dialog);
  };

  const resume = () => {
    cancelAnimationFrame(request);
    previous = performance.now();

    if (document.hidden) return;

    if (reduced.matches) {
      for (const draw of layers) draw(0, 0, 0, false);
    } else request = requestAnimationFrame(tick);
  };

  function work() {
    idle = 0;
    pauseUntil = performance.now() + 850;
  }

  document.addEventListener("scroll", work, {
    capture: true,
    passive: true,
    signal,
  });
  document.addEventListener("keydown", work, { signal });
  document.addEventListener("pointerdown", work, { signal });
  document.addEventListener(
    "pointermove",
    (e) => {
      target = (e.clientX / window.innerWidth) * 2 - 1;
      idle = 0;
    },
    { passive: true, signal },
  );
  document.addEventListener("visibilitychange", resume, { signal });
  reduced.addEventListener("change", resume, { signal });

  if (import.meta.env.DEV)
    window.addEventListener(
      "garden:gust",
      () => {
        elapsed = 144;
        idle = 146;
      },
      { signal },
    );
  resume();

  return () => {
    events.abort();
    cancelAnimationFrame(request);
  };
}

let stopClock: (() => void) | undefined;

export function animateGarden(
  surface: HTMLElement,
  settings: SakuraSettings,
  slot: GardenSlot,
) {
  const light =
    settings.quality === "eco" ||
    (settings.quality === "auto" &&
      (navigator.hardwareConcurrency <= 4 ||
        matchMedia("(pointer: coarse)").matches));

  const preview = slot === "preview";
  const foliage = slot === "heading";
  const canvas = foliage ? null : document.createElement("canvas");
  const ctx = canvas?.getContext("2d");

  let last = -1,
    visible = false,
    ready = false,
    wide = false;

  const draw: Frame = (time, idle, pointer, dialog) => {
    if (!time) {
      surface.style.translate = "";
      ctx?.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);

      return;
    }

    if (dialog && !preview) return;
    const hz = slot === "feed" ? 5 : light ? 15 : settings.fps;

    if (time >= last && time < last + 1 / hz - 0.001) return;
    last = time - last > 0.15 || time < last ? time : last + 1 / hz;
    const depth = settings.intensity / 100;
    const drift = settings.cursor ? pointer * depth : 0;

    if (foliage) {
      surface.style.translate = `${drift * 4}px ${depth * (1.3 * Math.sin(time * 0.85) + windAt(time).gust(0.4, 4) * 2)}px`;

      return;
    }

    if (ctx)
      paintGarden(ctx, { time, idle, drift, settings, light, wide, slot });
  };

  const sync = () => {
    if (ready && visible) {
      layers.add(draw);
      stopClock ??= startClock();
    } else {
      layers.delete(draw);

      if (!layers.size) {
        stopClock?.();
        stopClock = undefined;
      }
    }
  };

  const observer = new IntersectionObserver(([entry]) => {
    visible = !!entry?.isIntersecting;
    sync();
  });

  const size = new ResizeObserver(([entry]) => {
    if (!entry) return;
    const { width, height } = entry.contentRect;
    wide = width > height;
    ready =
      width > 0 &&
      height > 0 &&
      getComputedStyle(surface).backgroundImage !== "none";

    if (canvas && ctx && ready) {
      const scale = Math.min(
        slot === "feed" ? 0.5 : light ? 0.7 : 1.5,
        devicePixelRatio,
        (light ? 640 : 1440) / Math.max(width, height),
      );

      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      surface.append(canvas);
    } else canvas?.remove();

    sync();
  });

  observer.observe(surface);
  size.observe(surface);

  return () => {
    visible = false;
    sync();
    observer.disconnect();
    size.disconnect();
    canvas?.remove();
    surface.style.translate = "";
  };
}
