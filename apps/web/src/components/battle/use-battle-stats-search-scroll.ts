import { useEffect, type RefObject } from "react";
import { getPrefersReducedMotion } from "@lootlog/ui/hooks/use-prefers-reduced-motion";

export function useBattleStatsSearchScroll({
  viewportRef,
  searchKey,
  searchQuery,
  categories,
}: {
  viewportRef: RefObject<HTMLDivElement | null>;
  searchKey: string | null;
  searchQuery: string;
  categories: readonly { id: string }[];
}) {
  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- scrolls the matched stat row into view after the search renders
  useEffect(() => {
    if (!searchKey) return;

    const frame = requestAnimationFrame(() => {
      const viewport = viewportRef.current;

      if (!viewport) return;

      const row = Array.from(
        viewport.querySelectorAll<HTMLElement>("[data-battle-stat-search-key]"),
      ).find(
        (candidate) => candidate.dataset.battleStatSearchKey === searchKey,
      );

      if (!row) return;

      row.scrollIntoView({
        block: "center",
        behavior: getPrefersReducedMotion() ? "auto" : "smooth",
      });
    });

    return () => cancelAnimationFrame(frame);
  }, [viewportRef, searchKey, searchQuery, categories]);
}
