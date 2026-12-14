import { useSyncExternalStore } from "react";
import { useBuildSearchStore } from "@/lib/build-finder/build-search-store";

const NO_BUILD_SEARCHES = [] as const;

export const useAreBuildSearchesRestored = () =>
  useSyncExternalStore(
    useBuildSearchStore.persist.onFinishHydration,
    useBuildSearchStore.persist.hasHydrated,
    () => false,
  );

export const useBuildSearches = () => {
  const isRestored = useAreBuildSearchesRestored();
  const entries = useBuildSearchStore((state) => state.entries);

  return isRestored ? entries : NO_BUILD_SEARCHES;
};
