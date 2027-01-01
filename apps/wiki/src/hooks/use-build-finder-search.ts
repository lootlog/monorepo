import { useQueryClient } from "@tanstack/react-query";
import { buildSearchSummary } from "@/components/build-finder/build-search-summary";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { useFightOpponent } from "@/contexts/fight-opponent-context";
import { useBuildSearches } from "@/hooks/use-build-searches";
import { fightBlocker, useFighterProfile } from "@/hooks/use-fighter-profile";
import { useSkillTree } from "@/hooks/use-skill-tree";
import { useSetCatalogItems } from "@/hooks/use-worn-items";
import { t } from "@/i18n/messages";
import { type BuildRival, runBuildSearch } from "@/lib/build-finder/build-run";
import {
  type BuildSettings,
  tunesItems,
  DEFAULT_BUILD_SETTINGS,
  opponentWeight,
} from "@/lib/build-finder/build-settings";
import {
  buildSearchInputs,
  buildSearchSeed,
  rivalSetOf,
  startingBuild,
} from "@/lib/build-finder/build-search-inputs";
import {
  runningSearch,
  useBuildSearchStore,
} from "@/lib/build-finder/build-search-store";
import type { RosterOpponent } from "@/lib/build-finder/build-substitutes";
import {
  referenceLevel,
  referenceRoster,
} from "@/lib/build-finder/reference-builds";
import {
  type FightSide,
  RIVAL_SIDE,
  starterFacing,
} from "@/lib/fight/fight-run";
import { useFighterNames } from "@/lib/fight/fight-names";
import { setForFight } from "@/lib/fight/fight-conditions";
import { loadFighterProfile } from "@/lib/fight/load-fighter-profile";

const hasScope = (settings: BuildSettings) =>
  tunesItems(settings) || settings.skills || settings.mastery || settings.ai;

export const useBuildFinderSearch = (
  side: FightSide,
  target: BuildRival | undefined,
  selectedSettings?: BuildSettings,
) => {
  const { set: mySet } = useEquipmentSet();
  const { set: opponentSet } = useFightOpponent();
  const sets = { mine: mySet, opponent: opponentSet };
  const names = useFighterNames();
  const queryClient = useQueryClient();
  const searchedSet = sets[side];
  const availableLevel = referenceLevel(searchedSet.level);

  const against =
    target ??
    (sets[RIVAL_SIDE[side]].profession === null && availableLevel !== undefined
      ? "references"
      : "opponent");

  const isUniversal = against === "references";
  const rosterSets = isUniversal ? referenceRoster(searchedSet.level) : [];

  const { data: tree = [] } = useSkillTree(searchedSet.profession);

  const entries = useBuildSearches();
  const start = useBuildSearchStore((state) => state.start);
  const changeSettings = useBuildSearchStore((state) => state.changeSettings);

  const storedSettings = useBuildSearchStore((state) => state.settings);
  const settings = selectedSettings ?? storedSettings ?? DEFAULT_BUILD_SETTINGS;

  const source = startingBuild(searchedSet, settings);
  const searched = useFighterProfile(source);
  const searchedItems = useSetCatalogItems(source);

  const rival = useFighterProfile(
    setForFight(rivalSetOf({ side, against, sets, settings }), settings),
  );

  const active = runningSearch(entries);
  const blocker = fightBlocker(searched, isUniversal ? searched : rival);

  const notice =
    blocker === null
      ? isUniversal && rosterSets.length === 0
        ? t("buildFinder.rival.hint.none")
        : hasScope(settings)
          ? null
          : t("buildFinder.noScope")
      : blocker === "missingProfession"
        ? t(
            searchedSet.profession === null
              ? "buildFinder.presets.missingSubject"
              : "buildFinder.presets.missingOpponent",
          )
        : t(`fightPage.${blocker}`);

  const find = (chosen: BuildSettings) => {
    if (blocker !== null || active !== undefined || !hasScope(chosen))
      return null;

    const startedAt = performance.now();
    const subject = { side, against, sets, settings: chosen };
    const rivalSet = rivalSetOf(subject);
    const searchedFrom = startingBuild(searchedSet, chosen);
    const items = searchedItems.itemsById;

    const loadRoster = async (): Promise<RosterOpponent[] | null> => {
      const roster = await Promise.all(
        rosterSets
          .filter(
            ({ set }) =>
              set.profession &&
              opponentWeight(set.profession, chosen.opponentCounts) > 0,
          )
          .map(async ({ archetype, set: reference }) => {
            const set = setForFight(reference, chosen);
            const profile = await loadFighterProfile(queryClient, set);

            return profile ? { archetype, set: reference, profile } : null;
          }),
      );

      return roster.every((opponent) => opponent !== null) ? roster : null;
    };

    changeSettings(chosen);

    return start(
      {
        side,
        against,
        searched: {
          profession: searchedSet.profession,
          level: searchedSet.level,
        },
        rival: isUniversal
          ? null
          : { profession: rivalSet.profession, level: rivalSet.level },
        settings: chosen,
        inputs: buildSearchInputs(subject),
        summary: buildSearchSummary(side, against, chosen, searchedSet.level),
      },
      async ({ signal, onProgress }) => {
        const roster = await loadRoster().catch(() => null);

        const opponent = isUniversal
          ? roster?.[0]?.profile
          : await loadFighterProfile(
              queryClient,
              setForFight(rivalSet, chosen),
            ).catch(() => null);

        if (signal.aborted) return "aborted";

        if (!roster || !opponent) return "failed";

        return runBuildSearch(
          {
            set: searchedFrom,
            opponent,
            roster,
            names: {
              mine: names[side],
              opponent: names[RIVAL_SIDE[side]],
            },
            itemsById: items,
            tree,
          },
          { ...chosen, starter: starterFacing(side, chosen.starter) },
          {
            startedAt,
            queryClient,
            signal,
            seed: buildSearchSeed(subject),
            onProgress,
          },
        );
      },
    );
  };

  return {
    against,
    availableLevel,
    settings,
    changeSettings,
    searchedSet,
    active,
    notice,
    canFind: notice === null && active === undefined,
    find,
  };
};
