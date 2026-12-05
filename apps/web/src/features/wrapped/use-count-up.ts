import { formatWrappedCount } from "@lootlog/schema/wrapped-headline";
import { usePrefersReducedMotion } from "@lootlog/ui/hooks/use-prefers-reduced-motion";
import { clamp } from "es-toolkit";
import { useEffect, useState } from "react";

import type { WrappedHeadline } from "./wrapped-screen";

const COUNT_UP_MS = 900;

export const useCountUp = (headline: WrappedHeadline) => {
  const reducedMotion = usePrefersReducedMotion();
  const isAnimated = headline.count !== null && !reducedMotion;
  const [progress, setProgress] = useState(isAnimated ? 0 : 1);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- animation frame clock that counts the headline number up
  useEffect(() => {
    if (!isAnimated) return;

    const startedAt = performance.now();
    let frame = 0;

    const step = (time: number) => {
      const elapsed = clamp((time - startedAt) / COUNT_UP_MS, 0, 1);

      setProgress(1 - (1 - elapsed) ** 3);

      if (elapsed < 1) frame = requestAnimationFrame(step);
    };

    frame = requestAnimationFrame(step);

    return () => cancelAnimationFrame(frame);
  }, [isAnimated]);

  return headline.count === null || !isAnimated || progress >= 1
    ? headline.text
    : formatWrappedCount(Math.round(headline.count * progress));
};
