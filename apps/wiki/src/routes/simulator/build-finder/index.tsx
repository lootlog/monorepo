import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { type EquipmentSet, unequipSlot } from "@lootlog/domain/equipment-set";
import { BuildFinderOptions } from "@/components/build-finder/build-finder-options";
import { BuildSearchToolbar } from "@/components/build-finder/build-search-toolbar";
import { buildSearchSummary } from "@/components/build-finder/build-search-summary";
import { FightFighters } from "@/components/fight/fight-fighters";
import { useBuildSearches } from "@/hooks/use-build-searches";
import {
  runningSearch,
  useBuildSearchStore,
} from "@/lib/build-finder/build-search-store";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { useFightOpponent } from "@/contexts/fight-opponent-context";
import { fightBlocker, useFighterProfile } from "@/hooks/use-fighter-profile";
import { useSkillTree } from "@/hooks/use-skill-tree";
import { useSetCatalogItems } from "@/hooks/use-worn-items";
import { t } from "@/i18n/messages";
import {
  type BuildRival,
  DEFAULT_BUILD_SETTINGS,
  runBuildSearch,
} from "@/lib/build-finder/build-run";
import {
  buildSearchInputs,
  buildSearchSeed,
  rivalSetOf,
} from "@/lib/build-finder/build-search-inputs";
import {
  referenceLevel,
  referenceRoster,
} from "@/lib/build-finder/reference-builds";
import type { RosterOpponent } from "@/lib/build-finder/build-substitutes";
import { loadFighterProfile } from "@/lib/fight/load-fighter-profile";
import {
  type FightSide,
  RIVAL_SIDE,
  starterFacing,
} from "@/lib/fight/fight-run";
import { wikiPageHead } from "@/lib/link-preview";

type BuildFinderSearch = { for?: "opponent"; against?: "references" };

export const Route = createFileRoute("/simulator/build-finder/")({
  component: BuildFinderRoute,
  head: () =>
    wikiPageHead({
      path: "/simulator/build-finder",
      title: t("buildFinder.title"),
      description: t("buildFinder.description"),
      noindex: true,
    }),
  validateSearch: (search: {
    for?: unknown;
    against?: unknown;
  }): BuildFinderSearch => ({
    for: search.for === "opponent" ? search.for : undefined,
    against: search.against === "references" ? search.against : undefined,
  }),
});

const SIDE_NAMES = {
  mine: "fightPage.myName",
  opponent: "fightPage.opponentName",
} as const;

function BuildFinderRoute() {
  const { set: mySet } = useEquipmentSet();
  const { set: opponentSet } = useFightOpponent();
  const sets = { mine: mySet, opponent: opponentSet };
  const navigate = Route.useNavigate();
  const search = Route.useSearch();
  const side: FightSide = search.for ?? "mine";
  const against: BuildRival = search.against ?? "opponent";
  const isUniversal = against === "references";
  const queryClient = useQueryClient();
  const searchedSet = sets[side];
  const rosterSets = isUniversal ? referenceRoster(searchedSet.level) : [];
  const searched = useFighterProfile(searchedSet);
  const searchedItems = useSetCatalogItems(searchedSet);
  const { data: tree = [] } = useSkillTree(searchedSet.profession);

  const entries = useBuildSearches();
  const start = useBuildSearchStore((state) => state.start);
  const cancel = useBuildSearchStore((state) => state.cancel);
  const changeSettings = useBuildSearchStore((state) => state.changeSettings);

  const settings =
    useBuildSearchStore((state) => state.settings) ?? DEFAULT_BUILD_SETTINGS;

  const subject = { side, against, sets, settings };

  const withSettings = (set: EquipmentSet) =>
    settings.withoutBlessings ? unequipSlot(set, "blessing") : set;

  const rival = useFighterProfile(withSettings(rivalSetOf(subject)));
  const active = runningSearch(entries);
  const isRunning = active !== undefined;
  const inputs = buildSearchInputs(subject);

  const blocker = fightBlocker(searched, isUniversal ? searched : rival);
  const rivalProfile = rival.profile;

  const loadRoster = async (): Promise<RosterOpponent[]> => {
    const roster = await Promise.all(
      rosterSets.map(withSettings).map(async (set) => {
        const profile = await loadFighterProfile(queryClient, set);

        return profile ? [{ set, profile }] : [];
      }),
    );

    return roster.flat();
  };

  const find = () => {
    if (blocker !== null || isRunning) return;

    const rivalSet = rivalSetOf(subject);

    const job = {
      side,
      against,
      searched: {
        profession: searchedSet.profession,
        level: searchedSet.level,
      },
      rival: isUniversal
        ? null
        : { profession: rivalSet.profession, level: rivalSet.level },
      settings,
      inputs,
      summary: buildSearchSummary(side, against, settings, searchedSet.level),
    };

    const searchedFrom = searchedSet;
    const items = searchedItems.itemsById;

    const id = start(job, async ({ signal, onProgress }) => {
      const roster = await loadRoster().catch(() => null);
      const opponent = isUniversal ? roster?.[0]?.profile : rivalProfile;

      if (signal.aborted) return "aborted";

      if (!roster || !opponent) return "failed";

      return runBuildSearch(
        {
          set: searchedFrom,
          opponent,
          roster,
          names: {
            mine: t(SIDE_NAMES[side]),
            opponent: t(SIDE_NAMES[RIVAL_SIDE[side]]),
          },
          itemsById: items,
          tree,
        },
        { ...settings, starter: starterFacing(side, settings.starter) },
        { queryClient, signal, seed: buildSearchSeed(subject), onProgress },
      );
    });

    if (id !== null)
      void navigate({
        to: "/simulator/build-finder/results/$runId",
        params: { runId: id },
      });
  };

  const hasScope = settings.equipment || settings.skills || settings.mastery;

  const notice =
    blocker === null
      ? isUniversal && rosterSets.length === 0
        ? t("buildFinder.rival.hint.none")
        : hasScope
          ? null
          : t("buildFinder.noScope")
      : t(`fightPage.${blocker}`);

  return (
    <>
      <h1 className="sr-only">{t("buildFinder.title")}</h1>
      <BuildSearchToolbar
        summary={buildSearchSummary(side, against, settings, searchedSet.level)}
        settings={settings}
        onSettingsChange={changeSettings}
        running={active}
        notice={notice}
        onStart={find}
        onCancel={cancel}
      />
      <div className="grid items-start xl:grid-cols-[20rem_minmax(0,1fr)]">
        <div className="min-w-0 xl:sticky xl:top-(--page-column-top) xl:h-[calc(100dvh-var(--page-column-top))] xl:overflow-y-auto xl:border-r xl:border-border xl:[scrollbar-width:thin]">
          <FightFighters />
        </div>
        <div className="flex min-w-0 flex-col">
          <BuildFinderOptions
            side={side}
            onSideChange={(next) =>
              void navigate({
                search: {
                  ...search,
                  for: next === "opponent" ? next : undefined,
                },
                replace: true,
              })
            }
            rival={against}
            onRivalChange={(next) =>
              void navigate({
                search: {
                  ...search,
                  against: next === "references" ? next : undefined,
                },
                replace: true,
              })
            }
            referenceLevel={referenceLevel(searchedSet.level)}
            level={searchedSet.level}
            settings={settings}
            onChange={changeSettings}
            isRunning={isRunning}
          />
        </div>
      </div>
    </>
  );
}
