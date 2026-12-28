import { gardenExposure, useGardenLight } from "./use-garden-light";
import "./daylight.css";
import type { SakuraSettings } from "@lootlog/schema/interactive-theme";
import { useRef, useEffect, useEffectEvent, useState } from "react";
import "./garden.css";
import { GuardianMenu } from "./guardian-menu";
import type { GuardianAction } from "./guardian";
import { animateGarden, type GardenSlot } from "./motion";

export default function Garden({
  settings,
  slot = "preview",
}: {
  settings: SakuraSettings;
  slot?: GardenSlot;
}) {
  const light = useGardenLight(settings.timeOfDay);
  const [action, setAction] = useState<GuardianAction>("auto");
  const readAction = useEffectEvent(() => action);
  const animated = settings.animated && settings.intensity > 0;
  const ref = useRef<HTMLDivElement>(null);
  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- Attach and release the decorative canvas and its visibility observers
  useEffect(() => {
    const surface = ref.current;

    if (surface && animated && (settings.opacity > 0 || slot === "preview"))
      return animateGarden(surface, settings, slot, () => readAction());
  }, [animated, settings, slot]);
  const { brightness, opacity } = gardenExposure(settings);

  if (opacity === 0 && slot !== "preview") return null;

  const immersive = settings.variant === "immersive";

  const exposure = {
    navigation: opacity * 1.35,
    heading: opacity * 1.35,
    feed: opacity * (immersive ? 0.48 : 0.36),
    pond: opacity * (immersive ? 1.24 : 1.06),
    preview: brightness,
    vista: opacity * (immersive ? 0.56 : 0.37),
  };

  return (
    <div
      aria-hidden={slot !== "navigation"}
      className={`garden-slot garden-${slot}`}
      data-light={light}
      data-view={settings.variant}
    >
      <div
        aria-hidden="true"
        ref={ref}
        className="garden-art"
        style={{ opacity: Math.min(1, exposure[slot]) }}
      />
      {slot === "navigation" && animated && (
        <GuardianMenu action={action} onChange={setAction} />
      )}
    </div>
  );
}
