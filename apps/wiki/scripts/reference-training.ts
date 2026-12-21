import { rosterScorer } from "@/lib/build-finder/build-roster";
import {
  DEFAULT_BUILD_SETTINGS,
  DEFAULT_ITEM_FILTERS,
} from "@/lib/build-finder/build-settings";
import {
  BUILD_SEARCH_STARTS,
  findBuild,
  type BuildSearchInput,
} from "@/lib/build-finder/build-search";
import type { FighterProfile } from "@/lib/fight/fighter-profile";

export const LEAGUE_ROUNDS = 2;

export const REFERENCE_ITEM_FILTERS = () => ({
  ...DEFAULT_ITEM_FILTERS,
  referenceOnly: true,
});

export const trainReference = (
  input: Omit<
    BuildSearchInput,
    "names" | "levelAdvantage" | "starter" | "opponent"
  >,
  opponents: readonly FighterProfile[],
  scorer: Parameters<typeof rosterScorer>[1],
  round: number,
  onProgress: Parameters<typeof findBuild>[1]["onProgress"],
  onFinalist?: Parameters<typeof findBuild>[1]["onFinalist"],
) => {
  const [opponent] = opponents;

  if (!opponent) throw new Error("Missing reference opponents");

  return findBuild(
    {
      ...input,
      opponent,
      names: { mine: "mine", opponent: "opponent" },
      levelAdvantage: DEFAULT_BUILD_SETTINGS.levelAdvantage,
      starter: DEFAULT_BUILD_SETTINGS.starter,
    },
    {
      ...DEFAULT_BUILD_SETTINGS,
      itemFilters: REFERENCE_ITEM_FILTERS,
      seed: round,
      starts: BUILD_SEARCH_STARTS,
      skipAlternatives: true,
      onFinalist,
      ...rosterScorer(opponents, scorer),
      onProgress,
    },
  );
};
