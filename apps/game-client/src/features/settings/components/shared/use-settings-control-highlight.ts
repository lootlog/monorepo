import { useEffect, useRef } from "react";
import { useSettingsUiStore } from "@/features/settings/settings-ui.store";
import type { SettingsControlId } from "@/features/settings/settings-manifest";

export const useSettingsControlHighlight = <TElement extends HTMLElement>(
  controlId: SettingsControlId | undefined,
) => {
  const ref = useRef<TElement>(null);

  const highlighted = useSettingsUiStore(
    (state) =>
      controlId !== undefined && state.highlightedControlId === controlId,
  );

  const pendingScroll = useSettingsUiStore(
    (state) =>
      controlId !== undefined && state.pendingScrollControlId === controlId,
  );

  const clearPendingScroll = useSettingsUiStore(
    (state) => state.clearPendingScroll,
  );

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- scrolls the requested settings control into view and clears the request in its store
  useEffect(() => {
    if (!pendingScroll) return;
    ref.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    clearPendingScroll();
  }, [clearPendingScroll, pendingScroll]);

  return {
    ref,
    highlighted,
    dataAttributes: {
      "data-settings-control": controlId,
      "data-settings-highlighted": highlighted ? "true" : undefined,
    },
  };
};
