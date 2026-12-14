import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { type EquipmentSet, unequipSlot } from "@lootlog/domain/equipment-set";
import { BuildFinderOptions } from "@/components/build-finder/build-finder-options";
import { buildSearchSummary } from "@/components/build-finder/build-search-summary";
import { FightFighters } from "@/components/fight/fight-fighters";
import { FightToolbar } from "@/components/fight/fight-toolbar";
import { battleModeText } from "@/components/tactics/battle-mode-text";
import { runningSearch, useBuildSearch } from "@/contexts/build-search-context";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { fightBlocker, useFighterProfile } from "@/hooks/use-fighter-profile";
import { useSharedStoredState } from "@/hooks/use-shared-stored-state";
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
  rivalSetOf,
} from "@/lib/build-finder/build-search-inputs";
import {
  referenceLevel,
  referenceRoster,
} from "@/lib/build-finder/reference-builds";
import type { RosterOpponent } from "@/lib/build-finder/build-substitutes";
import { STORED_OPPONENT } from "@/lib/fight/fight-opponent";
import { loadFighterProfile } from "@/lib/fight/load-fighter-profile";
import {
  type FightSide,
  RIVAL_SIDE,
  starterFacing,
} from "@/lib/fight/fight-run";
import { textSeed } from "@/lib/fight/fight-random";
import { wikiPageHead } from "@/lib/link-preview";

type BuildFinderSearch = { for?: "opponent"; against?: "references" };

export const Route = createFileRoute("/build-finder")({
  component: BuildFinderRoute,
  head: () =>
    wikiPageHead({
      path: "/build-finder",
      title: t("buildFinder.title"),
      description: t("buildFinder.description"),
      noindex: true,
    }),
  validateSearch: (search: { for?: unknown; against?: unknown }) => {
    const valid: BuildFinderSearch = {};

    if (search.for === "opponent") valid.for = search.for;

    if (search.against === "references") valid.against = search.against;

    return valid;
  },
});

const SIDE_NAMES = {
  mine: "fightPage.myName",
  opponent: "fightPage.opponentName",
} as const;

function BuildFinderRoute() {
  const { set: mySet } = useEquipmentSet();
  const [opponentSet, updateOpponent] = useSharedStoredState(STORED_OPPONENT);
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

  const buildSearch = useBuildSearch();
  const { entries, start, cancel, changeSettings } = buildSearch;
  const settings = buildSearch.settings ?? DEFAULT_BUILD_SETTINGS;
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
        { queryClient, signal, seed: textSeed(inputs), onProgress },
      );
    });

    if (id !== null)
      void navigate({ to: "/build-finder/results", search: { run: id } });
  };

  const blockerNotice =
    blocker === null
      ? isUniversal && rosterSets.length === 0
        ? t("buildFinder.rival.hint.none")
        : isRunning && active.inputs !== inputs
          ? t("buildFinder.busy")
          : null
      : t(`fightPage.${blocker}`);

  const modes = {
    mine: battleModeText(mySet.tactics),
    opponent: battleModeText(opponentSet.tactics),
  };

  return (
    <div className="flex flex-col pb-10">
      <h1 className="sr-only">{t("buildFinder.title")}</h1>
      <FightToolbar current="buildFinder" />
      <div className="grid items-start gap-3 pt-3 xl:grid-cols-[23rem_minmax(0,1fr)]">
        <FightFighters
          opponentSet={opponentSet}
          updateOpponent={updateOpponent}
          onEdit={(edited) =>
            void navigate({ to: "/fight", search: { tab: edited } })
          }
        />
        <div className="flex min-w-0 flex-col gap-3">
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
            modes={modes}
            settings={settings}
            onChange={changeSettings}
            running={active}
            blocker={blockerNotice}
            onStart={find}
            onCancel={cancel}
          />
        </div>
      </div>
    </div>
  );
}
