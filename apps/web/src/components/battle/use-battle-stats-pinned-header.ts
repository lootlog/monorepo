import { observeScrollAreaInset } from "@lootlog/ui/lib/observe-scroll-area-inset";
import { useLayoutEffect, useRef } from "react";

export function useBattleStatsPinnedHeader(enabled: boolean) {
  const cardRef = useRef<HTMLDivElement>(null);
  const pinnedHeaderRef = useRef<HTMLDivElement>(null);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- ResizeObserver that sets the pinned header height custom property
  useLayoutEffect(() => {
    const card = cardRef.current;
    const header = pinnedHeaderRef.current;

    if (!enabled || !card || !header) return;

    const updatePinnedHeight = () => {
      card.style.setProperty(
        "--battle-stats-pinned-height",
        `${Math.ceil(header.getBoundingClientRect().height)}px`,
      );
    };

    const stopTrackingHeader = observeScrollAreaInset(header);

    updatePinnedHeight();
    const observer = new ResizeObserver(updatePinnedHeight);
    observer.observe(header);

    return () => {
      observer.disconnect();
      stopTrackingHeader?.();
    };
  });

  return { cardRef, pinnedHeaderRef };
}
