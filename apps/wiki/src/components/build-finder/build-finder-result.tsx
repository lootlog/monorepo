import { SectionCard } from "@lootlog/ui/components/section-card";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import type { BuildSearchEntry } from "@/lib/build-finder/build-search-store";
import { t } from "@/i18n/messages";
import type { BuildMatchup } from "@/lib/build-finder/build-substitutes";
import type { SkillDefinition } from "@/lib/skills/skill-tree";
import { BuildAlternatives } from "./build-alternatives";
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
};

export function BuildFinderResult({
  entry,
  tree,
  isStale,
  onApply,
  onUndo,
  onSimulate,
}: BuildFinderResultProps) {
  const { run } = entry;
  const { proposal, itemsById, matchups } = run;
  const [reference] = matchups;

  return (
    <div className="flex min-w-0 flex-col gap-3 text-sm motion-safe:animate-rise-in">
      <BuildResultSummary
        entry={entry}
        isStale={isStale}
        onApply={onApply}
        onUndo={onUndo}
      />
      {proposal.improves ? <BuildResultChanges run={run} tree={tree} /> : null}
      {reference ? (
        <SectionCard
          variant="flat"
          aria-label={t("buildFinder.matchups.title")}
        >
          <SectionCardHeader
            title={t("buildFinder.matchups.title")}
            description={t("buildFinder.universalNote", {
              level: reference.opponent.level ?? 0,
            })}
          />
          <div className="@container flex flex-col gap-5 p-4">
            <BuildMatchups
              matchups={matchups}
              showsProposed={proposal.improves}
              onSimulate={onSimulate}
            />
            {proposal.improves ? (
              <BuildSubstitutes
                base={proposal.set}
                matchups={matchups}
                itemsById={itemsById}
              />
            ) : null}
          </div>
        </SectionCard>
      ) : null}
      {proposal.alternatives.length > 0 ? (
        <SectionCard
          variant="flat"
          aria-label={t("buildFinder.alternatives.title")}
        >
          <SectionCardHeader
            title={t("buildFinder.alternatives.title")}
            description={t("buildFinder.alternatives.hint")}
          />
          <div className="p-4">
            <BuildAlternatives
              base={proposal.set}
              baseWinRate={
                proposal.improves
                  ? proposal.proposed.winRate
                  : proposal.current.winRate
              }
              alternatives={proposal.alternatives}
              itemsById={itemsById}
            />
          </div>
        </SectionCard>
      ) : null}
      <SectionCard variant="flat" aria-label={t("buildFinder.facts.title")}>
        <SectionCardHeader title={t("buildFinder.facts.title")} />
        <div className="@container p-4">
          <BuildSearchFacts run={run} />
        </div>
      </SectionCard>
    </div>
  );
}
