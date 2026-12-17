import { useAnimationEffects } from "@/hooks/use-animation-effects";
import { useEffect } from "react";

const REDUCED_MOTION_CLASS_NAME = "ll-reduced-motion";

export const AnimationEffectsRootClass = () => {
  const animationEffectsEnabled = useAnimationEffects();

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- toggles the reduced motion class on the Lootlog root element
  useEffect(() => {
    const root = document.getElementById("lootlog-root");

    if (!root) return;

    root.classList.toggle(REDUCED_MOTION_CLASS_NAME, !animationEffectsEnabled);

    return () => {
      root.classList.remove(REDUCED_MOTION_CLASS_NAME);
    };
  }, [animationEffectsEnabled]);

  return null;
};
