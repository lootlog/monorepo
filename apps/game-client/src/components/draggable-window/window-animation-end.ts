import type { AnimationEvent } from "react";
import type { WindowAnimationPhase } from "@/hooks/ui/use-window-presence";

export const DESKTOP_WINDOW_ANIMATION = "ll-window";

export const endsWindowAnimation = (
  event: AnimationEvent<HTMLElement>,
  animationPrefix: string,
  animationPhase: WindowAnimationPhase,
) =>
  event.currentTarget === event.target &&
  (animationPhase === "enter" || animationPhase === "exit") &&
  event.animationName === `${animationPrefix}-${animationPhase}`;
