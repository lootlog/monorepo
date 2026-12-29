import type { KeyboardEvent } from "react";
import type { WindowAnimationPhase } from "@/hooks/ui/use-window-presence";

export const closeWindowOnEscape = (
  event: KeyboardEvent<HTMLElement>,
  {
    animationPhase,
    closable,
    onClose,
  }: {
    animationPhase: WindowAnimationPhase;
    closable: boolean;
    onClose: (() => void) | undefined;
  },
) => {
  if (event.key !== "Escape" || event.nativeEvent.isComposing) return;

  event.stopPropagation();

  if (event.defaultPrevented || !closable || !onClose) return;

  if (animationPhase === "exit") return;
  event.preventDefault();
  onClose();
};
