import { createFileRoute, Link } from "@tanstack/react-router";
import { TriangleAlert, WandSparkles } from "lucide-react";
import type { EquipmentSet } from "@lootlog/domain/equipment-set";
import { Button } from "@lootlog/ui/components/button";
import { EmptyState } from "@lootlog/ui/components/empty-state";
import { SectionCard } from "@lootlog/ui/components/section-card";
import { BuildFinderResult } from "@/components/build-finder/build-finder-result";
import { BuildSearchList } from "@/components/build-finder/build-search-list";
import { BuildSearchProgress } from "@/components/build-finder/build-search-progress";
import { FightToolbar } from "@/components/fight/fight-toolbar";
import {
  type BuildSearchEntry,
  useBuildSearch,
} from "@/contexts/build-search-context";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { useSharedStoredState } from "@/hooks/use-shared-stored-state";
import { useSkillTree } from "@/hooks/use-skill-tree";
import { t } from "@/i18n/messages";
import { DEFAULT_BUILD_SETTINGS } from "@/lib/build-finder/build-run";
import { buildSearchInputs } from "@/lib/build-finder/build-search-inputs";
import { STORED_OPPONENT } from "@/lib/fight/fight-opponent";
import { type FightSide, RIVAL_SIDE } from "@/lib/fight/fight-run";
import { wikiPageHead } from "@/lib/link-preview";

type BuildResultsSearch = { run?: number };

export const Route = createFileRoute("/build-finder_/results")({
  component: BuildResultsRoute,
  head: () =>
    wikiPageHead({
      path: "/build-finder/results",
      title: t("buildFinder.results.title"),
      description: t("buildFinder.results.description"),
      noindex: true,
    }),
  validateSearch: (search: { run?: unknown }): BuildResultsSearch => {
    const run = Number(search.run);

    return Number.isSafeInteger(run) && run > 0 ? { run } : {};
  },
});

type DoneEntry = Extract<BuildSearchEntry, { status: "done" }>;

function BuildResultsRoute() {
  const { set: mySet, replace } = useEquipmentSet();
  const [opponentSet, updateOpponent] = useSharedStoredState(STORED_OPPONENT);
  const navigate = Route.useNavigate();
  const { run: runId } = Route.useSearch();
  const buildSearch = useBuildSearch();
  const { entries, cancel, markApplied, dismiss } = buildSearch;
  const selected = entries.find((entry) => entry.id === runId) ?? entries[0];

  const { data: tree = [] } = useSkillTree(
    selected?.status === "done" ? selected.run.from.profession : null,
  );

  const sets = { mine: mySet, opponent: opponentSet };

  const applySet = (target: FightSide, set: EquipmentSet) => {
    if (target === "mine") replace(set);
    else updateOpponent(() => set);
  };

  const isStale = (entry: DoneEntry) =>
    !entry.isApplied &&
    entry.inputs !==
      buildSearchInputs({
        side: entry.side,
        against: entry.against,
        sets,
        settings: buildSearch.settings ?? DEFAULT_BUILD_SETTINGS,
      });

  return (
    <div className="flex flex-col pb-10">
      <h1 className="sr-only">{t("buildFinder.results.title")}</h1>
      <FightToolbar current="buildResults" />
      {selected ? (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 pt-3 lg:grid-cols-[19rem_minmax(0,1fr)]">
          <div className="lg:sticky lg:top-28">
            <BuildSearchList
              entries={entries}
              selectedId={selected.id}
              onDismiss={dismiss}
            />
          </div>
          {selected.status === "running" ? (
            <BuildSearchProgress
              key={selected.id}
              entry={selected}
              onCancel={cancel}
            />
          ) : selected.status === "failed" ? (
            <SectionCard key={selected.id}>
              <EmptyState
                icon={TriangleAlert}
                title={t("buildFinder.results.failed")}
                description={t("buildFinder.history.failed")}
                action={
                  <Button
                    size="sm"
                    nativeButton={false}
                    render={
                      <Link
                        to="/build-finder"
                        search={{
                          for:
                            selected.side === "opponent"
                              ? selected.side
                              : undefined,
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
          ) : (
            <BuildFinderResult
              key={selected.id}
              entry={selected}
              tree={tree}
              isStale={isStale(selected)}
              onApply={() => {
                applySet(selected.side, selected.run.proposal.set);
                markApplied(selected.id, true);
              }}
              onUndo={() => {
                applySet(selected.side, selected.run.from);
                markApplied(selected.id, false);
              }}
              onSimulate={({ opponent, substitute }) => {
                applySet(
                  selected.side,
                  substitute?.set ?? selected.run.proposal.set,
                );
                applySet(RIVAL_SIDE[selected.side], opponent);
                void navigate({ to: "/fight" });
              }}
            />
          )}
        </div>
      ) : (
        <SectionCard className="mt-3">
          <EmptyState
            icon={WandSparkles}
            title={t("buildFinder.results.emptyTitle")}
            description={t("buildFinder.results.emptyDescription")}
            action={
              <Button
                size="sm"
                nativeButton={false}
                render={<Link to="/build-finder" />}
              >
                {t("buildFinder.results.setUp")}
              </Button>
            }
          />
        </SectionCard>
      )}
    </div>
  );
}
