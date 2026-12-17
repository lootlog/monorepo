import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type RefObject,
} from "react";

const SLIDE_DURATION_MS = 8000;

export const useWrappedAutoplay = ({
  activeSlideId,
  enabled,
  interactionEnabled,
  stageRef,
  onAdvance,
}: {
  activeSlideId: string;
  enabled: boolean;
  interactionEnabled: boolean;
  stageRef: RefObject<HTMLElement | null>;
  onAdvance: () => void;
}) => {
  const [slideProgress, setSlideProgress] = useState({
    slideId: activeSlideId,
    value: 0,
  });

  const [isUserPaused, setIsUserPaused] = useState(false);
  const [isInteractionActive, setIsInteractionActive] = useState(false);
  const isInteractionPaused = interactionEnabled && isInteractionActive;
  const elapsedRef = useRef({ slideId: activeSlideId, milliseconds: 0 });
  const advance = useEffectEvent(onAdvance);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- selection, visibility, pointer and focus listeners that pause autoplay while the viewer interacts
  useEffect(() => {
    if (!interactionEnabled) {
      return;
    }

    const stage = stageRef.current;

    if (!stage) {
      return;
    }

    const activeReasons = new Set<string>();

    const updateInteractionState = () => {
      setIsInteractionActive(activeReasons.size > 0);
    };

    const addReason = (reason: string) => {
      activeReasons.add(reason);
      updateInteractionState();
    };

    const removeReason = (reason: string) => {
      activeReasons.delete(reason);
      updateInteractionState();
    };

    const handleSelectionChange = () => {
      const selection = document.getSelection();

      const selectionInsideStage =
        selection !== null &&
        !selection.isCollapsed &&
        selection.rangeCount > 0 &&
        stage.contains(selection.getRangeAt(0).commonAncestorContainer);

      if (selectionInsideStage) {
        addReason("selection");

        return;
      }

      removeReason("selection");
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        addReason("visibility");

        return;
      }

      removeReason("visibility");
    };

    const handleFocusOut = () => {
      requestAnimationFrame(() => {
        if (!stage.contains(document.activeElement)) {
          removeReason("focus");
        }
      });
    };

    const handlePointerEnter = () => addReason("pointer");
    const handlePointerLeave = () => removeReason("pointer");
    const handleFocusIn = () => addReason("focus");

    stage.addEventListener("pointerenter", handlePointerEnter);
    stage.addEventListener("pointerleave", handlePointerLeave);
    stage.addEventListener("focusin", handleFocusIn);
    stage.addEventListener("focusout", handleFocusOut);
    document.addEventListener("selectionchange", handleSelectionChange);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    handleVisibilityChange();

    if (stage.matches(":hover")) {
      addReason("pointer");
    }

    if (stage.contains(document.activeElement)) {
      addReason("focus");
    }

    return () => {
      document.removeEventListener("selectionchange", handleSelectionChange);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      stage.removeEventListener("pointerenter", handlePointerEnter);
      stage.removeEventListener("pointerleave", handlePointerLeave);
      stage.removeEventListener("focusin", handleFocusIn);
      stage.removeEventListener("focusout", handleFocusOut);
    };
  }, [interactionEnabled, stageRef]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- animation frame clock that advances the slide progress and the slide
  useEffect(() => {
    if (!enabled || isUserPaused || isInteractionPaused) {
      return;
    }

    const resumedMilliseconds =
      elapsedRef.current.slideId === activeSlideId
        ? elapsedRef.current.milliseconds
        : 0;

    const startedAt = performance.now() - resumedMilliseconds;
    let animationFrameId = 0;

    const updateProgress = (timestamp: number) => {
      const elapsedMilliseconds = timestamp - startedAt;
      elapsedRef.current = {
        slideId: activeSlideId,
        milliseconds: elapsedMilliseconds,
      };
      setSlideProgress({
        slideId: activeSlideId,
        value: Math.min(elapsedMilliseconds / SLIDE_DURATION_MS, 1),
      });

      if (elapsedMilliseconds >= SLIDE_DURATION_MS) {
        elapsedRef.current = { slideId: activeSlideId, milliseconds: 0 };
        setSlideProgress({ slideId: activeSlideId, value: 0 });
        advance();

        return;
      }

      animationFrameId = requestAnimationFrame(updateProgress);
    };

    animationFrameId = requestAnimationFrame(updateProgress);

    return () => cancelAnimationFrame(animationFrameId);
  }, [activeSlideId, enabled, isInteractionPaused, isUserPaused]);

  const reset = () => {
    elapsedRef.current = { slideId: activeSlideId, milliseconds: 0 };
    setSlideProgress({ slideId: activeSlideId, value: 0 });
  };

  return {
    progress: slideProgress.slideId === activeSlideId ? slideProgress.value : 0,
    isUserPaused,
    toggleUserPaused: () => setIsUserPaused((paused) => !paused),
    reset,
  };
};
