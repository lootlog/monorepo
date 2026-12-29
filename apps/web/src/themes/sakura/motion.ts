import {
  type Guardian,
  type GuardianAction,
  guardianCycle,
  loadGuardian,
} from "./guardian";
import { headingPetals } from "./petals";
import type { SakuraSettings } from "@lootlog/schema/interactive-theme";
import { paintGarden } from "./paint";
import { windAt } from "./weather";

export type GardenSlot =
  | "navigation"
  | "heading"
  | "feed"
  | "pond"
  | "preview"
  | "vista";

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
    busyUntil = 0,
    speed = 1,
    previous = 0,
    request = 0,
    target = 0,
    pointer = 0;

  const tick = (now: number) => {
    request = requestAnimationFrame(tick);

    if (now - previous < 1000 / 30 - 0.5) return;
    const dt = Math.min(0.1, (now - previous) / 1000);
    previous = now;

    const dialog = Boolean(
      document.querySelector(
        '[role="dialog"],[role="alertdialog"],dialog[open]',
      ),
    );

    const pace = now < busyUntil || dialog ? 0.42 : 1;
    speed += (pace - speed) * (1 - Math.exp(-dt * 6));
    elapsed += dt * speed;
    idle += dt;
    pointer += (target - pointer) * (1 - Math.exp(-dt * 2));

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
    busyUntil = performance.now() + 300;
  }

  document.addEventListener("scroll", work, {
    capture: true,
    passive: true,
    signal,
  });
  document.addEventListener("keydown", work, { signal });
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

  if (import.meta.env.DEV) {
    window.addEventListener(
      "garden:gust",
      () => {
        elapsed = 144;
        idle = 146;
      },
      { signal },
    );
    window.addEventListener(
      "garden:rest",
      () => {
        elapsed = 160;
        idle = 160;
      },
      { signal },
    );
  }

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
  readAction: () => GuardianAction,
) {
  const light =
    settings.quality === "eco" ||
    (settings.quality === "auto" &&
      (navigator.hardwareConcurrency <= 4 ||
        matchMedia("(pointer: coarse)").matches));

  const preview = slot === "preview";
  const foliage = slot === "heading";
  const hz = slot === "feed" ? 5 : light || foliage ? 15 : settings.fps;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");

  let requested = false;
  let sprite: Guardian | undefined;
  let disposed = false;
  let rest = 0;
  let action: GuardianAction = "auto";
  let actionStart = 0;

  const updateGuardian = (time: number, idle: number) => {
    if (!requested) {
      requested = true;
      void loadGuardian()
        .then((image) => {
          if (disposed) image.model?.dispose();
          else sprite = image;
        })
        .catch(() => undefined);
    }

    if (sprite && !surface.dataset.guardian) surface.dataset.guardian = "ready";
    const next = readAction();

    if (action !== next || time < actionStart) {
      action = next;
      actionStart = time;
    }

    const asleep =
      action === "sleep" ||
      (action === "auto" &&
        settings.rare &&
        idle >= 120 &&
        guardianCycle(time) > 70);

    rest = asleep
      ? Math.min(1, rest + 1 / (2.55 * hz))
      : Math.max(0, rest - 1 / (1.7 * hz));
  };

  let last = -1,
    visible = false,
    ready = false,
    wide = false,
    shedding = false;

  const draw: Frame = (time, idle, pointer, dialog) => {
    if (!time) {
      delete surface.dataset.guardian;
      ctx?.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);

      return;
    }

    if (dialog && !preview && slot !== "navigation") return;

    if (time >= last && time < last + 1 / hz - 0.001) return;
    last = time - last > 0.15 || time < last ? time : last + 1 / hz;
    const depth = settings.intensity / 100;
    const drift = settings.cursor ? pointer * depth : 0;

    if (foliage) {
      const wind = windAt(time);
      const scatter = wind.gust(0.8, 7.2);

      if (ctx && settings.petals > 0 && (scatter || shedding)) {
        headingPetals(
          ctx,
          time,
          depth * Math.min(1, scatter * 4),
          settings.petals,
        );
        shedding = scatter > 0;
      }

      return;
    }

    if (!ctx) return;

    if (slot === "navigation") updateGuardian(time, idle);

    paintGarden(ctx, {
      time,
      idle,
      drift,
      settings,
      light,
      wide,
      slot,
      guardian: sprite,
      action,
      actionTime: time - actionStart,
      rest,
    });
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

    if (ctx && ready && (!foliage || settings.petals > 0)) {
      const scale = Math.min(
        slot === "feed" ? 0.5 : light ? 0.7 : 1.5,
        devicePixelRatio,
        (light ? 640 : 1440) / Math.max(width, height),
      );

      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      surface.append(canvas);
    } else canvas.remove();

    sync();
  });

  observer.observe(surface);
  size.observe(surface);

  return () => {
    disposed = true;
    sprite?.model?.dispose();
    visible = false;
    sync();
    observer.disconnect();
    size.disconnect();
    canvas.remove();
    delete surface.dataset.guardian;
  };
}
