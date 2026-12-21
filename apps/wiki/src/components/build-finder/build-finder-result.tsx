import { BuildFightGuide } from "./build-fight-guide";
import { SectionCard } from "@lootlog/ui/components/section-card";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import type { BuildSearchEntry } from "@/lib/build-finder/build-search-store";
import { t } from "@/i18n/messages";
import type { BuildMatchup } from "@/lib/build-finder/build-substitutes";
import type { SkillDefinition } from "@/lib/skills/skill-tree";
import { BuildAlternatives } from "./build-alternatives";
import type { BuildChangeRerun } from "./build-item-change";
import { BuildMatchups } from "./build-matchups";
import { BuildResultChanges } from "./build-result-changes";
import { BuildResultSummary } from "./build-result-summary";
import { BuildSearchFacts } from "./build-search-facts";
import { BuildSubstitutes } from "./build-substitutes";

type BuildFinderResultProps = {
  entry: Extract<BuildSearchEntry, { status: "done" }>;
  tree: readonly SkillDefinition[];
  isStale: boolean;
  onApply: () => void;
  onUndo: () => void;
  onSimulate: (matchup: BuildMatchup) => void;
  rerun: BuildChangeRerun;
};

export function BuildFinderResult({
  entry,
  tree,
  isStale,
  onApply,
  onUndo,
  onSimulate,
  rerun,
}: BuildFinderResultProps) {
  const { run } = entry;
  const { proposal, itemsById, matchups } = run;
  const [reference] = matchups;
  const showProposal = proposal.improves || run.generated === true;

  return (
    <div className="flex min-w-0 flex-col text-sm motion-safe:animate-rise-in">
      <BuildResultSummary
        entry={entry}
        isStale={isStale}
        onApply={onApply}
        onUndo={onUndo}
      />
      {run.guides ? (
        <BuildFightGuide run={run} tree={tree} proposed={showProposal} />
      ) : null}
      {showProposal ? (
        <BuildResultChanges run={run} tree={tree} rerun={rerun} />
      ) : null}
      {reference ? (
        <SectionCard
          variant="band"
          aria-label={t("buildFinder.matchups.title")}
        >
          <SectionCardHeader
            variant="band"
            title={t("buildFinder.matchups.title")}
            description={t("buildFinder.universalNote", {
              level: reference.opponent.level ?? 0,
            })}
          />
          <div className="@container flex flex-col gap-5 px-3 py-4 sm:px-4">
            <BuildMatchups
              matchups={matchups}
              showsProposed={showProposal}
              generated={!!run.generated}
              onSimulate={onSimulate}
            />
            {matchups.some(({ substitute }) => substitute) ||
            (entry.settings.equipment &&
              (entry.settings.startFromScratch ||
                entry.settings.maxItemChanges === null)) ? (
              <BuildSubstitutes
                proposed={showProposal}
                base={showProposal ? proposal.set : run.from}
                matchups={matchups}
                itemsById={itemsById}
              />
            ) : null}
          </div>
        </SectionCard>
      ) : null}
      {proposal.alternatives.length > 0 ? (
        <SectionCard
          variant="band"
          aria-label={t("buildFinder.alternatives.title")}
        >
          <SectionCardHeader
            variant="band"
            title={t("buildFinder.alternatives.title")}
            description={t("buildFinder.alternatives.hint")}
          />
          <div className="px-3 py-4 sm:px-4">
            <BuildAlternatives
              base={proposal.set}
              baseWinRate={
                showProposal
                  ? proposal.proposed.winRate
                  : proposal.current.winRate
              }
              alternatives={proposal.alternatives}
              itemsById={itemsById}
            />
          </div>
        </SectionCard>
      ) : null}
      <SectionCard variant="band" aria-label={t("buildFinder.facts.title")}>
        <SectionCardHeader
          variant="band"
          title={t("buildFinder.facts.title")}
        />
        <div className="@container px-3 py-4 sm:px-4">
          <BuildSearchFacts run={run} />
        </div>
      </SectionCard>
    </div>
  );
}
