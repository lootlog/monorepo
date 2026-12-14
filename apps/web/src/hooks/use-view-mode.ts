import { useLocalStorage, useMediaQuery } from "usehooks-ts";
import type { ViewMode } from "@lootlog/ui/components/view-mode-toggle";

const ALWAYS = "all";

export const useViewMode = (
  storageKey: string,
  defaultValue: ViewMode = "grid",
  gridMediaQuery: string = ALWAYS,
  narrowViewMode: ViewMode = "list",
) => {
  const [storedViewMode, setViewMode] = useLocalStorage<ViewMode>(
    storageKey,
    defaultValue,
  );

  const canChooseViewMode = useMediaQuery(gridMediaQuery);

  return {
    viewMode: canChooseViewMode ? storedViewMode : narrowViewMode,
    setViewMode,
    canChooseViewMode,
  };
};
