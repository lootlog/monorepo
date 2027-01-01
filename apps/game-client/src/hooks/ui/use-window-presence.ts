import { useEffect, useState } from "react";
import { useAnimationEffects } from "@/hooks/use-animation-effects";

const WINDOW_EXIT_RETENTION_MS = 180;

const WINDOW_ENTRY_RETENTION_MS = 240;

export type WindowAnimationPhase = "enter" | "exit" | "open" | "preparing";

type WindowEntryState = {
  animationEffectsEnabled: boolean;
  entryAnimationCompleted: boolean;
  entryAnimationStarted: boolean;
  isOpen: boolean;
};

const resolveWindowEntryInput = (
  current: WindowEntryState,
  isOpen: boolean,
  animationEffectsEnabled: boolean,
): WindowEntryState => {
  const nextState = {
    ...current,
    animationEffectsEnabled,
    isOpen,
  };

  if (!animationEffectsEnabled && isOpen) {
    nextState.entryAnimationStarted = true;
    nextState.entryAnimationCompleted = true;
  } else if (animationEffectsEnabled && !isOpen) {
    nextState.entryAnimationStarted = false;
    nextState.entryAnimationCompleted = false;
  }

  return nextState;
};

export const useWindowRetention = (isOpen: boolean) => {
  const animationEffectsEnabled = useAnimationEffects();
  const [retainedForExit, setRetainedForExit] = useState(isOpen);
  const shouldRender = isOpen || (animationEffectsEnabled && retainedForExit);

  if (retainedForExit !== shouldRender) setRetainedForExit(shouldRender);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- timer that drops the closed window after its exit animation
  useEffect(() => {
    if (isOpen || !shouldRender) return;

    const timeoutId = window.setTimeout(
      () => setRetainedForExit(false),
      WINDOW_EXIT_RETENTION_MS,
    );

    return () => window.clearTimeout(timeoutId);
  }, [isOpen, shouldRender]);

  return {
    animationEffectsEnabled,
    shouldRender,
    finishExit: () => setRetainedForExit(false),
  };
};

export const useWindowPresence = (isOpen: boolean) => {
  const { animationEffectsEnabled, shouldRender, finishExit } =
    useWindowRetention(isOpen);

  const [presenceState, setPresenceState] = useState<WindowEntryState>({
    animationEffectsEnabled,
    entryAnimationCompleted: !animationEffectsEnabled,
    entryAnimationStarted: !animationEffectsEnabled,
    isOpen,
  });

  let currentPresenceState = presenceState;

  if (
    presenceState.animationEffectsEnabled !== animationEffectsEnabled ||
    presenceState.isOpen !== isOpen
  ) {
    currentPresenceState = resolveWindowEntryInput(
      presenceState,
      isOpen,
      animationEffectsEnabled,
    );
    setPresenceState(currentPresenceState);
  }

  const { entryAnimationCompleted, entryAnimationStarted } =
    currentPresenceState;

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- starts the window entry animation on the next animation frame
  useEffect(() => {
    if (
      !isOpen ||
      !animationEffectsEnabled ||
      entryAnimationStarted ||
      entryAnimationCompleted
    ) {
      return;
    }

    const animationFrameId = window.requestAnimationFrame(() => {
      setPresenceState((current) =>
        current.isOpen && current.animationEffectsEnabled
          ? { ...current, entryAnimationStarted: true }
          : current,
      );
    });

    return () => window.cancelAnimationFrame(animationFrameId);
  }, [
    animationEffectsEnabled,
    entryAnimationCompleted,
    entryAnimationStarted,
    isOpen,
  ]);

  let phase: WindowAnimationPhase = "open";

  if (animationEffectsEnabled && !isOpen) {
    phase = "exit";
  } else if (animationEffectsEnabled && !entryAnimationCompleted) {
    phase = entryAnimationStarted ? "enter" : "preparing";
  }

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- timer that completes the window entry animation
  useEffect(() => {
    if (phase !== "enter") return;

    const timeoutId = window.setTimeout(() => {
      setPresenceState((current) => ({
        ...current,
        entryAnimationCompleted: true,
      }));
    }, WINDOW_ENTRY_RETENTION_MS);

    return () => window.clearTimeout(timeoutId);
  }, [phase]);

  const onAnimationEnd = () => {
    if (phase === "enter") {
      setPresenceState((current) => ({
        ...current,
        entryAnimationCompleted: true,
      }));

      return;
    }

    if (phase === "exit") finishExit();
  };

  return { onAnimationEnd, phase, shouldRender };
};
