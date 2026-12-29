import { useEffect, useRef } from "react";

export function useAutoClose(
  paused: boolean,
  seconds: number,
  onClose: () => void,
) {
  const elapsed = useRef(0);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- pauses the window's auto-close timer during user interaction
  useEffect(() => {
    if (!seconds || paused) return;
    const start = performance.now();

    const timer = setTimeout(
      onClose,
      Math.max(0, seconds * 1000 - elapsed.current),
    );

    return () => {
      clearTimeout(timer);
      elapsed.current += performance.now() - start;
    };
  }, [seconds, paused, onClose]);
}
