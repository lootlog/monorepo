import type { SakuraSettings } from "@lootlog/schema/interactive-theme";
import { useLayoutEffect } from "react";
import "./moonlight.css";

export const useGardenPalette = (settings: SakuraSettings | undefined) => {
  const { animated, interactions } = settings ?? {};

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- applies the authorized palette and motion preferences to the document and its portals
  useLayoutEffect(() => {
    if (animated === undefined) return;
    const { dataset } = document.documentElement;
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
      delete dataset.theme;
      delete dataset.animated;
      delete dataset.interactions;
    };
  }, [animated, interactions]);
};
