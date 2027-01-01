import { createFileRoute, Link } from "@tanstack/react-router";
import { SearchX, TriangleAlert } from "lucide-react";
import type { EquipmentSet } from "@lootlog/domain/equipment-set";
import { Button } from "@lootlog/ui/components/button";
import { EmptyState } from "@lootlog/ui/components/empty-state";
import { SectionCard } from "@lootlog/ui/components/section-card";
import { BuildFinderResult } from "@/components/build-finder/build-finder-result";
import { BuildSearchProgress } from "@/components/build-finder/build-search-progress";
import { useBuildSearches } from "@/hooks/use-build-searches";
import {
  type BuildSearchEntry,
  useBuildSearchStore,
} from "@/lib/build-finder/build-search-store";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { useFightOpponent } from "@/contexts/fight-opponent-context";
import { useSkillTree } from "@/hooks/use-skill-tree";
import { t } from "@/i18n/messages";
import { useBuildFinderSearch } from "@/hooks/use-build-finder-search";
import {
  type BuildSettings,
  completeBuildSettings,
  DEFAULT_BUILD_SETTINGS,
  withItemExcluded,
  withSlotsLocked,
} from "@/lib/build-finder/build-settings";
import { recommendedBuild } from "@/lib/build-finder/build-run";
import { buildSearchInputs } from "@/lib/build-finder/build-search-inputs";
import { type FightSide, RIVAL_SIDE } from "@/lib/fight/fight-run";
import { fightRules } from "@/lib/fight/fight-conditions";

export const Route = createFileRoute("/simulator/build-finder/results/$runId")({
  component: BuildResultRoute,
});

type DoneEntry = Extract<BuildSearchEntry, { status: "done" }>;

function BuildResultRoute() {
  const { set: mySet, replace } = useEquipmentSet();
  const opponent = useFightOpponent();
  const navigate = Route.useNavigate();
  const { runId } = Route.useParams();
  const cancel = useBuildSearchStore((state) => state.cancel);
  const markApplied = useBuildSearchStore((state) => state.markApplied);
  const settings = useBuildSearchStore((state) => state.settings);
  const selected = useBuildSearches().find((entry) => entry.id === runId);

  const { data: tree = [] } = useSkillTree(
    selected?.status === "done" ? selected.run.from.profession : null,
  );

  const finder = useBuildFinderSearch(
    selected?.side ?? "mine",
    selected?.against ?? "opponent",
    selected?.settings,
  );

  const sets = { mine: mySet, opponent: opponent.set };

  const searchAgain = (settings: BuildSettings) => {
    const id = finder.find(settings);

    if (id !== null) void navigate({ params: { runId: id } });
  };

  const applySet = (target: FightSide, set: EquipmentSet) => {
    if (target === "mine") replace(set);
    else opponent.update(() => set);
  };

  const isStale = (entry: DoneEntry) =>
    !entry.isApplied &&
    entry.inputs !==
      buildSearchInputs({
        side: entry.side,
        against: entry.against,
        sets,
        settings: settings ?? DEFAULT_BUILD_SETTINGS,
      });

  if (!selected) {
    return (
      <SectionCard variant="band">
        <EmptyState
          icon={SearchX}
          title={t("buildFinder.results.missingTitle")}
          description={t("buildFinder.results.missingDescription")}
          action={
            <Button
              size="sm"
              nativeButton={false}
              render={<Link to="/simulator/build-finder" />}
            >
              {t("buildFinder.results.newSearch")}
            </Button>
          }
        />
      </SectionCard>
    );
  }

  if (selected.status === "running") {
    return (
      <BuildSearchProgress
        key={selected.id}
        entry={selected}
        onCancel={cancel}
      />
    );
  }

  if (selected.status === "failed") {
    return (
      <SectionCard variant="band" key={selected.id}>
        <EmptyState
          icon={TriangleAlert}
          title={
            selected.reason === "noItems"
              ? t("buildFinder.results.noItems")
              : t("buildFinder.results.failed")
          }
          description={
            selected.reason === "noItems"
              ? t("buildFinder.history.noItems")
              : t("buildFinder.history.failed")
          }
          action={
            <Button
              size="sm"
              nativeButton={false}
              render={
                <Link
                  to="/simulator/build-finder"
                  search={{
                    for:
                      selected.side === "opponent" ? selected.side : undefined,
                    against:
                      selected.against === "references"
                        ? selected.against
                        : undefined,
                  }}
                />
              }
            >
              {t("buildFinder.results.backToSetup")}
            </Button>
          }
        />
      </SectionCard>
    );
  }

  return (
    <BuildFinderResult
      key={selected.id}
      entry={selected}
      tree={tree}
      isStale={isStale(selected)}
      onApply={() => {
        applySet(selected.side, selected.run.proposal.set);
        markApplied(selected.id, sets[selected.side]);
      }}
      onUndo={() => {
        applySet(selected.side, selected.previousSet ?? selected.run.from);
        markApplied(selected.id, undefined);
      }}
      rerun={{
        isAvailable: finder.canFind && !selected.isApplied,
        onKeep: selected.settings.startFromScratch
          ? undefined
          : (slotId) => {
              const settings = completeBuildSettings(selected.settings);

              searchAgain(
                withSlotsLocked(settings, [
                  ...new Set([...settings.lockedSlots, slotId]),
                ]),
              );
            },
        onExclude: (item) =>
          searchAgain(
            withItemExcluded(completeBuildSettings(selected.settings), item),
          ),
      }}
      onSimulate={({ opponent: rival, substitute }) => {
        applySet(
          selected.side,
          substitute?.set ?? recommendedBuild(selected.run),
        );
        applySet(RIVAL_SIDE[selected.side], rival);
        void navigate({
          to: "/simulator",
          search: fightRules(selected.settings),
        });
      }}
    />
  );
}
