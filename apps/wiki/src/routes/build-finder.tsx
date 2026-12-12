import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  type EquipmentSet,
  encodeEquipmentSet,
  unequipSlot,
} from "@lootlog/domain/equipment-set";
import { PortalPageHeader } from "@lootlog/ui/components/portal-page-header";
import { BuildFinderOptions } from "@/components/build-finder/build-finder-options";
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
import { STORED_OPPONENT } from "@/lib/fight/fight-opponent";
import { textSeed } from "@/lib/fight/fight-random";
import { wikiPageHead } from "@/lib/link-preview";

export const Route = createFileRoute("/build-finder")({
  component: BuildFinderRoute,
  head: () =>
    wikiPageHead({
      path: "/build-finder",
      title: t("buildFinder.title"),
      description: t("buildFinder.description"),
      noindex: true,
    }),
});

type FinderRun = BuildRun & {
  readonly inputs: string;
  readonly appliedInputs: string | null;
};

const inputsOf = (
  mine: EquipmentSet,
  opponent: EquipmentSet,
  settings: BuildSettings,
) =>
  [
    encodeEquipmentSet(mine),
    encodeEquipmentSet(opponent),
    JSON.stringify(settings),
  ].join("|");

function BuildFinderRoute() {
  const { set: mySet, replace } = useEquipmentSet();
  const [opponentSet, updateOpponent] = useSharedStoredState(STORED_OPPONENT);
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const mine = useFighterProfile(mySet);
  const myItems = useSetCatalogItems(mySet);
  const { data: tree = [] } = useSkillTree(mySet.profession);
  const [settings, setSettings] = useState(DEFAULT_BUILD_SETTINGS);

  const opponent = useFighterProfile(
    settings.withoutBlessings
      ? unequipSlot(opponentSet, "blessing")
      : opponentSet,
  );

  const [progress, setProgress] = useState<BuildRunProgress | null>(null);
  const [run, setRun] = useState<FinderRun | null>(null);
  const [failedInputs, setFailedInputs] = useState<string | null>(null);
  const running = useRef<AbortController | null>(null);

  const inputs = inputsOf(mySet, opponentSet, settings);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- abandons the running build search when its inputs change or the page unmounts
  useEffect(() => () => running.current?.abort(), [inputs]);

  const blocker = fightBlocker(mine, opponent);
  const opponentProfile = opponent.profile;

  const find = async () => {
    if (blocker !== null || !opponentProfile) return;

    running.current?.abort();
    const controller = new AbortController();
    running.current = controller;
    setRun(null);
    setFailedInputs(null);

    const found = await runBuildSearch(
      {
        set: mySet,
        opponent: opponentProfile,
        names: {
          mine: t("fightPage.myName"),
          opponent: t("fightPage.opponentName"),
        },
        itemsById: myItems.itemsById,
        tree,
      },
      settings,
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
        : null
      : t(`fightPage.${blocker}`);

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
              isApplied={isApplied}
              onApply={() => {
                replace(run.proposal.set);
                setRun({
                  ...run,
                  appliedInputs: inputsOf(
                    run.proposal.set,
                    opponentSet,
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
