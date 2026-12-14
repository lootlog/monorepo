import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  EMPTY_EQUIPMENT_SET,
  type EquipmentSet,
  encodeEquipmentSet,
  unequipSlot,
} from "@lootlog/domain/equipment-set";
import { PortalPageHeader } from "@lootlog/ui/components/portal-page-header";
import {
  type BuildRival,
  BuildFinderOptions,
} from "@/components/build-finder/build-finder-options";
import { BuildFinderResult } from "@/components/build-finder/build-finder-result";
import { FightFighters } from "@/components/fight/fight-fighters";
import { WikiPage } from "@/components/layout/wiki-page";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { fightBlocker, useFighterProfile } from "@/hooks/use-fighter-profile";
import { useSharedStoredState } from "@/hooks/use-shared-stored-state";
import { useSkillTree } from "@/hooks/use-skill-tree";
import { useSetCatalogItems } from "@/hooks/use-worn-items";
import { t } from "@/i18n/messages";
import {
  type BuildRun,
  type BuildRunProgress,
  type BuildSettings,
  DEFAULT_BUILD_SETTINGS,
  runBuildSearch,
} from "@/lib/build-finder/build-run";
import {
  referenceLevel,
  referenceRoster,
} from "@/lib/build-finder/reference-builds";
import type { RosterOpponent } from "@/lib/build-finder/build-substitutes";
import { STORED_OPPONENT } from "@/lib/fight/fight-opponent";
import { loadFighterProfile } from "@/lib/fight/load-fighter-profile";
import type { FightSide, FightStarter } from "@/lib/fight/fight-run";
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

type FinderRun = BuildRun & {
  readonly inputs: string;
  readonly appliedInputs: string | null;
};

const inputsOf = (
  side: FightSide,
  against: BuildRival,
  searched: EquipmentSet,
  rival: EquipmentSet,
  settings: BuildSettings,
) =>
  [
    side,
    against,
    encodeEquipmentSet(searched),
    encodeEquipmentSet(rival),
    JSON.stringify(settings),
  ].join("|");

const RIVAL_SIDE = { mine: "opponent", opponent: "mine" } as const;

const SIDE_NAMES = {
  mine: "fightPage.myName",
  opponent: "fightPage.opponentName",
} as const;

const starterFor = (side: FightSide, starter: FightStarter): FightStarter =>
  side === "mine" || starter === "random" ? starter : RIVAL_SIDE[starter];

function BuildFinderRoute() {
  const { set: mySet, replace } = useEquipmentSet();
  const [opponentSet, updateOpponent] = useSharedStoredState(STORED_OPPONENT);
  const navigate = Route.useNavigate();
  const search = Route.useSearch();
  const side: FightSide = search.for ?? "mine";
  const against: BuildRival = search.against ?? "opponent";
  const isUniversal = against === "references";
  const queryClient = useQueryClient();
  const searchedSet = side === "mine" ? mySet : opponentSet;
  const facedSet = side === "mine" ? opponentSet : mySet;
  const rivalSet = isUniversal ? EMPTY_EQUIPMENT_SET : facedSet;
  const rosterSets = isUniversal ? referenceRoster(searchedSet.level) : [];
  const searched = useFighterProfile(searchedSet);
  const searchedItems = useSetCatalogItems(searchedSet);
  const { data: tree = [] } = useSkillTree(searchedSet.profession);
  const [settings, setSettings] = useState(DEFAULT_BUILD_SETTINGS);

  const withSettings = (set: EquipmentSet) =>
    settings.withoutBlessings ? unequipSlot(set, "blessing") : set;

  const rival = useFighterProfile(withSettings(rivalSet));

  const [progress, setProgress] = useState<BuildRunProgress | null>(null);
  const [run, setRun] = useState<FinderRun | null>(null);
  const [failedInputs, setFailedInputs] = useState<string | null>(null);
  const running = useRef<AbortController | null>(null);

  const inputs = inputsOf(side, against, searchedSet, rivalSet, settings);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- abandons the running build search when its inputs change or the page unmounts
  useEffect(() => () => running.current?.abort(), [inputs]);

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

  const find = async () => {
    if (blocker !== null) return;

    running.current?.abort();
    const controller = new AbortController();
    running.current = controller;
    setRun(null);
    setFailedInputs(null);

    const roster = await loadRoster().catch(() => null);
    const opponent = isUniversal ? roster?.[0]?.profile : rivalProfile;

    if (controller.signal.aborted) return;

    if (!roster || !opponent) {
      running.current = null;
      setFailedInputs(inputs);

      return;
    }

    const found = await runBuildSearch(
      {
        set: searchedSet,
        opponent,
        roster,
        names: {
          mine: t(SIDE_NAMES[side]),
          opponent: t(SIDE_NAMES[RIVAL_SIDE[side]]),
        },
        itemsById: searchedItems.itemsById,
        tree,
      },
      { ...settings, starter: starterFor(side, settings.starter) },
      {
        queryClient,
        signal: controller.signal,
        seed: textSeed(inputs),
        onProgress: setProgress,
      },
    );

    if (running.current === controller) {
      running.current = null;
      setProgress(null);
    }

    if (found === "failed") setFailedInputs(inputs);
    else if (found !== "aborted") {
      setRun({ ...found, inputs, appliedInputs: null });
    }
  };

  const isApplied = run !== null && run.appliedInputs === inputs;
  const shown = run !== null && (run.inputs === inputs || isApplied);

  const blockerNotice =
    blocker === null
      ? failedInputs === inputs
        ? t("fightPage.itemsFailed")
        : isUniversal && rosterSets.length === 0
          ? t("buildFinder.rival.hint.none")
          : null
      : t(`fightPage.${blocker}`);

  const applySet = (target: FightSide, set: EquipmentSet) => {
    if (target === "mine") replace(set);
    else updateOpponent(() => set);
  };

  return (
    <WikiPage>
      <PortalPageHeader
        title={t("buildFinder.title")}
        description={t("buildFinder.description")}
      />
      <div className="grid items-start gap-3 xl:grid-cols-[23rem_minmax(0,1fr)]">
        <FightFighters
          opponentSet={opponentSet}
          updateOpponent={updateOpponent}
          onEdit={(side) =>
            void navigate({ to: "/fight", search: { tab: side } })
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
            settings={settings}
            onChange={setSettings}
            progress={progress}
            blocker={blockerNotice}
            onStart={() => void find()}
            onCancel={() => running.current?.abort()}
          />
          {shown ? (
            <BuildFinderResult
              run={run}
              tree={tree}
              side={side}
              isApplied={isApplied}
              onSimulate={({ opponent, substitute }) => {
                applySet(side, substitute?.set ?? run.proposal.set);
                applySet(RIVAL_SIDE[side], opponent);
                void navigate({ to: "/fight" });
              }}
              onApply={() => {
                applySet(side, run.proposal.set);

                setRun({
                  ...run,
                  appliedInputs: inputsOf(
                    side,
                    against,
                    run.proposal.set,
                    rivalSet,
                    settings,
                  ),
                });
              }}
            />
          ) : null}
        </div>
      </div>
    </WikiPage>
  );
}
