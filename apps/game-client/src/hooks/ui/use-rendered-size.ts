import { useLayoutEffect, useState, type RefObject } from "react";
import type { WindowSize } from "./window-viewport";

export const useRenderedSize = (
  ref: RefObject<HTMLElement | null>,
  initialSize: WindowSize,
  elementKey?: string | null,
) => {
  const [renderedSize, setRenderedSize] = useState(initialSize);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- ResizeObserver that tracks the element's rendered size
  useLayoutEffect(() => {
    const element = ref.current;

    if (!element) return;

    const observer = new ResizeObserver((entries) => {
      const entry = entries.at(-1);

      if (!entry) return;
      const width = Math.round(entry.contentRect.width);
      const height = Math.round(entry.contentRect.height);

      setRenderedSize((current) =>
        current.width === width && current.height === height
          ? current
          : { width, height },
      );
    });

    observer.observe(element);

    return () => observer.disconnect();
  }, [ref, elementKey]);

  return renderedSize;
};
