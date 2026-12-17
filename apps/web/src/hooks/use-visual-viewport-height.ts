import { useEffect } from "react";

const VARIABLE = "--visual-viewport-height";

export const useVisualViewportHeight = (enabled: boolean) => {
  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- visual viewport resize listener that sets the viewport height custom property
  useEffect(() => {
    const viewport = window.visualViewport;

    if (!enabled || !viewport) return;

    const { style } = document.documentElement;

    const update = () => style.setProperty(VARIABLE, `${viewport.height}px`);

    update();
    viewport.addEventListener("resize", update);

    return () => {
      viewport.removeEventListener("resize", update);
      style.removeProperty(VARIABLE);
    };
  }, [enabled]);
};
