import { useQueryClient } from "@tanstack/react-query";
import { type EquipmentSet, unequipSlot } from "@lootlog/domain/equipment-set";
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
  DEFAULT_BUILD_SETTINGS,
} from "@/lib/build-finder/build-settings";
import {
  buildSearchInputs,
  buildSearchSeed,
  rivalSetOf,
} from "@/lib/build-finder/build-search-inputs";
import {
  runningSearch,
  useBuildSearchStore,
} from "@/lib/build-finder/build-search-store";
import type { RosterOpponent } from "@/lib/build-finder/build-substitutes";
import { referenceRoster } from "@/lib/build-finder/reference-builds";
import {
  type FightSide,
  RIVAL_SIDE,
  starterFacing,
} from "@/lib/fight/fight-run";
import { useFighterNames } from "@/lib/fight/fight-names";
import { loadFighterProfile } from "@/lib/fight/load-fighter-profile";

export const useBuildFinderSearch = (side: FightSide, against: BuildRival) => {
  const { set: mySet } = useEquipmentSet();
  const { set: opponentSet } = useFightOpponent();
  const sets = { mine: mySet, opponent: opponentSet };
  const names = useFighterNames();
  const isUniversal = against === "references";
  const queryClient = useQueryClient();
  const searchedSet = sets[side];
  const rosterSets = isUniversal ? referenceRoster(searchedSet.level) : [];
  const searched = useFighterProfile(searchedSet);
  const searchedItems = useSetCatalogItems(searchedSet);
  const { data: tree = [] } = useSkillTree(searchedSet.profession);

  const entries = useBuildSearches();
  const start = useBuildSearchStore((state) => state.start);
  const changeSettings = useBuildSearchStore((state) => state.changeSettings);

  const settings =
    useBuildSearchStore((state) => state.settings) ?? DEFAULT_BUILD_SETTINGS;

  const withoutBlessings = (set: EquipmentSet, chosen: BuildSettings) =>
    chosen.withoutBlessings ? unequipSlot(set, "blessing") : set;

  const rival = useFighterProfile(
    withoutBlessings(rivalSetOf({ side, against, sets, settings }), settings),
  );

  const active = runningSearch(entries);
  const blocker = fightBlocker(searched, isUniversal ? searched : rival);

  const hasScope = settings.equipment || settings.skills || settings.mastery;

  const notice =
    blocker === null
      ? isUniversal && rosterSets.length === 0
        ? t("buildFinder.rival.hint.none")
        : hasScope
          ? null
          : t("buildFinder.noScope")
      : t(`fightPage.${blocker}`);

  const find = (chosen: BuildSettings) => {
    if (blocker !== null || active !== undefined) return null;

    const subject = { side, against, sets, settings: chosen };
    const rivalSet = rivalSetOf(subject);
    const searchedFrom = searchedSet;
    const items = searchedItems.itemsById;

    const loadRoster = async (): Promise<RosterOpponent[]> => {
      const roster = await Promise.all(
        rosterSets.map(async ({ archetype, set: reference }) => {
          const set = withoutBlessings(reference, chosen);
          const profile = await loadFighterProfile(queryClient, set);

          return profile ? [{ archetype, set, profile }] : [];
        }),
      );

      return roster.flat();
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
              withoutBlessings(rivalSet, chosen),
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
    settings,
    changeSettings,
    searchedSet,
    active,
    notice,
    canFind: notice === null && active === undefined,
    find,
  };
};
