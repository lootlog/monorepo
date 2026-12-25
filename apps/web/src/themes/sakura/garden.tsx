import type { SakuraSettings } from "@lootlog/schema/interactive-theme";
import { useRef, useEffect } from "react";
import "./garden.css";
import { animateGarden, type GardenSlot } from "./motion";

export default function Garden({
  settings,
  slot = "preview",
}: {
  settings: SakuraSettings;
  slot?: GardenSlot;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- Attach and release the decorative canvas and its visibility observers
  useEffect(() => {
    const surface = ref.current;

    if (
      surface &&
      settings.animated &&
      settings.intensity > 0 &&
      (settings.opacity > 0 || slot === "preview")
    )
      return animateGarden(surface, settings, slot);
  }, [settings, slot]);
  const brightness = 1 - settings.dimming * 0.005;
  const opacity = (brightness * settings.opacity) / 100;

  return (
    <div
      aria-hidden="true"
      className={`garden-slot garden-${slot}`}
      data-view={settings.variant}
    >
      <div
        ref={ref}
        className="garden-art"
        style={{
          opacity:
            slot === "feed"
              ? opacity * (settings.variant === "immersive" ? 0.78 : 0.68)
              : slot === "preview"
                ? brightness
                : Math.min(1, opacity * 1.35),
        }}
      />
    </div>
  );
}
