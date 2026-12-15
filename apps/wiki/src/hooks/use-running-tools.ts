import {
  runningSearch,
  useBuildSearchStore,
} from "@/lib/build-finder/build-search-store";
import { useFightSimulationStore } from "@/lib/fight/fight-simulation-store";

const percentOf = (share: number) => Math.round(share * 100);

export const useRunningTools = () => {
  const fight = useFightSimulationStore(({ running }) =>
    running ? percentOf(running.share) : null,
  );

  const buildFinder = useBuildSearchStore(({ entries }) => {
    const search = runningSearch(entries);

    return search?.status === "running"
      ? percentOf(search.progress?.share ?? 0)
      : null;
  });

  return { fight, buildFinder };
};
