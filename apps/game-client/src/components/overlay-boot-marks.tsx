import { useIsFetching } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { markBootMilestone } from "@/lib/boot-timing";

export const OverlayBootMarks = () => {
  const fetchingCount = useIsFetching();
  const fetchStarted = useRef(false);
  const settled = useRef(false);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- records the overlay-committed boot milestone after the first commit
  useEffect(() => {
    markBootMilestone("overlay-committed");
  }, []);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- records the overlay-settled boot milestone once the first fetches finish
  useEffect(() => {
    if (settled.current) return;

    if (fetchingCount > 0) {
      fetchStarted.current = true;

      return;
    }

    if (!fetchStarted.current) return;
    settled.current = true;
    markBootMilestone("overlay-settled");
  }, [fetchingCount]);

  return null;
};
