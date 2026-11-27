import { usePrefersReducedMotion } from "@lootlog/ui/hooks/use-prefers-reduced-motion";
import { useEffect, useState } from "react";
import { formatCount } from "./wrapped-format";
import type { WrappedHeadline } from "./wrapped-slides";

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
      const elapsed = Math.min(1, (time - startedAt) / COUNT_UP_MS);

      setProgress(1 - (1 - elapsed) ** 3);

      if (elapsed < 1) frame = requestAnimationFrame(step);
    };

    frame = requestAnimationFrame(step);

    return () => cancelAnimationFrame(frame);
  }, [isAnimated]);

  return headline.count === null || !isAnimated || progress >= 1
    ? headline.text
    : formatCount(Math.round(headline.count * progress));
};
