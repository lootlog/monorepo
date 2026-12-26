import { useSyncExternalStore } from "react";
import type { SakuraSettings } from "@lootlog/schema/interactive-theme";

export function gardenExposure({ dimming, opacity }: SakuraSettings) {
  const brightness = 1 - dimming * 0.005;

  return { brightness, opacity: (brightness * opacity) / 100 };
}

function localLight() {
  const hour = new Date().getHours();

  if (hour < 5 || hour >= 21) return "moonlight";

  if (hour < 8) return "dawn";

  if (hour < 17) return "spring";

  if (hour < 19) return "golden-hour";

  return "twilight";
}

const listeners = new Set<() => void>();

let timer: number | undefined;

function updateLight() {
  for (const notify of listeners) notify();
}

function subscribeClock(notify: () => void) {
  listeners.add(notify);

  if (listeners.size === 1) {
    timer = window.setInterval(updateLight, 60_000);
    document.addEventListener("visibilitychange", updateLight);
  }

  return () => {
    listeners.delete(notify);

    if (!listeners.size) {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", updateLight);
    }
  };
}

const fixed = () => () => undefined;

export function useGardenLight(time: SakuraSettings["timeOfDay"]) {
  const automatic = time === "auto";

  const light = useSyncExternalStore(
    automatic ? subscribeClock : fixed,
    localLight,
  );

  return automatic ? light : (time ?? "moonlight");
}
