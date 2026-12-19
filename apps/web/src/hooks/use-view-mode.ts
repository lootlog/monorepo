import { useMediaQuery } from "usehooks-ts";
import type { ViewMode } from "@lootlog/ui/components/view-mode-toggle";
import { useLocalStorage } from "@lootlog/ui/hooks/use-local-storage";
import { Schema } from "effect";

const ALWAYS = "all";

const StoredViewMode = Schema.Literals(["list", "grid"]);

export const useViewMode = (
  storageKey: string,
  defaultValue: ViewMode = "grid",
  gridMediaQuery: string = ALWAYS,
  narrowViewMode: ViewMode = "list",
) => {
  const [storedViewMode, setViewMode] = useLocalStorage<ViewMode>(
    storageKey,
    defaultValue,
    StoredViewMode,
  );

  const canChooseViewMode = useMediaQuery(gridMediaQuery);

  return {
    viewMode: canChooseViewMode ? storedViewMode : narrowViewMode,
    setViewMode,
    canChooseViewMode,
  };
};
