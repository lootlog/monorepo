import type { RefCallback } from "react";

const TURN_MS = 6400;

const VISIBILITY_THRESHOLD = 0.6;

export const createSketchMotion = (): RefCallback<HTMLDivElement> => {
  const headers = new Map<Element, boolean>();
  let observer: IntersectionObserver | undefined;
  let active: Element | undefined;
  let timer: number | undefined;
  let reduced: MediaQueryList | undefined;

  const sync = () => {
    const visible = Array.from(headers.keys()).filter((node) =>
      headers.get(node),
    );

    const dialogs = visible.filter((node) =>
      node.closest('[role="dialog"], [role="alertdialog"]'),
    );

    const queue = dialogs.length ? dialogs : visible;

    const next =
      document.hidden || reduced?.matches
        ? undefined
        : active && queue.includes(active)
          ? active
          : queue[0];

    if (active !== next || queue.length < 2) {
      window.clearTimeout(timer);
      timer = undefined;
    }

    if (active !== next) {
      active?.removeAttribute("data-sketch-active");
      active = next;
      active?.setAttribute("data-sketch-active", "");
    }

    if (active && queue.length > 1 && timer === undefined) {
      timer = window.setTimeout(advance, TURN_MS);
    }
  };

  function advance() {
    timer = undefined;

    if (active) {
      headers.delete(active);
      headers.set(active, true);
      active.removeAttribute("data-sketch-active");
      active = undefined;
    }

    sync();
  }

  return (header) => {
    if (!header || !("IntersectionObserver" in window)) return;

    if (!observer) {
      reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
      reduced.addEventListener("change", sync);
      document.addEventListener("visibilitychange", sync);

      observer = new IntersectionObserver(
        (entries) => {
          for (const { target, intersectionRatio } of entries) {
            if (headers.has(target))
              headers.set(target, intersectionRatio >= VISIBILITY_THRESHOLD);
          }

          sync();
        },
        { threshold: VISIBILITY_THRESHOLD },
      );
    }

    headers.set(header, false);
    observer.observe(header);

    return () => {
      observer?.unobserve(header);
      headers.delete(header);

      if (!headers.size) {
        observer?.disconnect();
        observer = undefined;
        reduced?.removeEventListener("change", sync);
        document.removeEventListener("visibilitychange", sync);
      }

      sync();
    };
  };
};
