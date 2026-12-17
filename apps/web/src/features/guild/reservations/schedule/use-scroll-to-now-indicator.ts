import { useEffect, useEffectEvent, type RefObject } from "react";
import {
  getPageScroller,
  usePageScrollsDocument,
} from "@lootlog/ui/hooks/use-page-scroll";

export const useScrollToNowIndicator = (
  nowRef: RefObject<HTMLElement | null>,
  isNowShown: boolean,
) => {
  const scrollsDocument = usePageScrollsDocument();

  const scrollToNow = useEffectEvent((nowIndicator: HTMLElement) => {
    const scrollViewport = nowIndicator.closest<HTMLElement>(
      '[data-slot="scroll-area-viewport"]',
    );

    if (scrollViewport) scrollViewport.scrollLeft = 0;

    const scroller = getPageScroller(scrollViewport, scrollsDocument);

    if (!scroller) return;

    const { top, bottom } = scroller.getVisibleBand();

    scroller.scrollTo({
      top: Math.max(
        0,
        scroller.getScrollTop() +
          nowIndicator.getBoundingClientRect().top -
          (top + bottom) / 2,
      ),
    });
  });

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- scrolls the schedule to the now indicator when it appears
  useEffect(() => {
    const nowIndicator = nowRef.current;

    if (!isNowShown || !nowIndicator) return;
    scrollToNow(nowIndicator);
  }, [isNowShown, nowRef]);
};
