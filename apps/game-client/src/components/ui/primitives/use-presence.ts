import { useLayoutEffect, useRef, useState } from "react";

export const usePresence = <Element extends HTMLElement>(open: boolean) => {
  const [mounted, setMounted] = useState(open);
  const elementRef = useRef<Element>(null);

  if (open && !mounted) setMounted(true);

  const ending = mounted && !open;

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- unmounts the element once the exit animations the browser started for it have finished
  useLayoutEffect(() => {
    if (!ending) return undefined;

    const animations = elementRef.current?.getAnimations?.() ?? [];

    if (animations.length === 0) {
      setMounted(false);

      return undefined;
    }

    let cancelled = false;

    void Promise.allSettled(
      animations.map((animation) => animation.finished),
    ).then(() => {
      if (!cancelled) setMounted(false);
    });

    return () => {
      cancelled = true;
    };
  }, [ending]);

  return { elementRef, ending, mounted: mounted || open };
};
