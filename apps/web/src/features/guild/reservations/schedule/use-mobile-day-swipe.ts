import { useEffect, useState } from "react";

const MOBILE_DAY_SWIPE_MEDIA_QUERY = "(pointer: coarse) and (hover: none)";

const getIsMobileDaySwipeEnabled = () =>
  window.matchMedia(MOBILE_DAY_SWIPE_MEDIA_QUERY).matches;

export function useMobileDaySwipe() {
  const [isEnabled, setIsEnabled] = useState(getIsMobileDaySwipeEnabled);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- media query listener that enables day swiping on small screens
  useEffect(() => {
    const mediaQueryList = window.matchMedia(MOBILE_DAY_SWIPE_MEDIA_QUERY);
    const updateMatchState = () => setIsEnabled(mediaQueryList.matches);

    mediaQueryList.addEventListener("change", updateMatchState);
    updateMatchState();

    return () => {
      mediaQueryList.removeEventListener("change", updateMatchState);
    };
  }, []);

  return isEnabled;
}
