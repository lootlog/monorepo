import { gardenExposure, useGardenLight } from "./use-garden-light";
import type { SakuraSettings } from "@lootlog/schema/interactive-theme";
import { useLayoutEffect } from "react";
import "./moonlight.css";
import "./panorama.css";

export const useGardenPalette = (settings: SakuraSettings | undefined) => {
  const light = useGardenLight(settings?.timeOfDay);
  const { animated, interactions, rain = false } = settings ?? {};
  const opacity = settings ? gardenExposure(settings).opacity : 0;

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- applies the authorized palette and motion preferences to the document and its portals
  useLayoutEffect(() => {
    if (animated === undefined) return;
    const { dataset } = document.documentElement;
    document.documentElement.style.setProperty("--garden-ink", String(opacity));
    dataset.gardenLight = light;
    document.documentElement.toggleAttribute("data-garden-rain", rain);
    dataset.theme = "sakura";
    dataset.animated = String(animated);
    dataset.interactions = String(interactions);

    const syncVisibility = () => {
      document.documentElement.toggleAttribute(
        "data-decoration-paused",
        document.hidden,
      );
    };

    syncVisibility();
    document.addEventListener("visibilitychange", syncVisibility);

    return () => {
      document.removeEventListener("visibilitychange", syncVisibility);
      document.documentElement.removeAttribute("data-decoration-paused");
      document.documentElement.style.removeProperty("--garden-ink");
      document.documentElement.removeAttribute("data-garden-rain");
      delete dataset.gardenLight;
      delete dataset.theme;
      delete dataset.animated;
      delete dataset.interactions;
    };
  }, [animated, interactions, light, opacity, rain]);
};
