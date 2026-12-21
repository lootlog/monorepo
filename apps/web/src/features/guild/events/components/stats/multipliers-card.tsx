import { BandSection } from "@lootlog/ui/components/band-section";
import type { TFunction } from "i18next";
import type { EventConfig } from "../../hooks/queries/use-kill-detail";
import { ScoringRulesOverview } from "./scoring-rules-overview";

interface MultipliersCardProps {
  eventConfig: EventConfig;
  hasAnalysis?: boolean;
  highlightedRuleIds?: string[];
  t: TFunction;
}

const EMPTY_RULE_IDS: string[] = [];

export const MultipliersCard = ({
  eventConfig,
  hasAnalysis = true,
  highlightedRuleIds = EMPTY_RULE_IDS,
  t,
}: MultipliersCardProps) => {
  const { firstSpawnPoints, pointsMultiplier } = eventConfig;
  const fixed = Number.isFinite(firstSpawnPoints);
  const advanced = !fixed && eventConfig.scoringMode === "ADVANCED";
  const rules = eventConfig.scoringRules?.rules ?? [];

  return (
    <BandSection
      id="kill-scoring-rules"
      title={t("events.killDetail.multipliers.title")}
      count={advanced ? rules.length : undefined}
      tiled
    >
      {fixed || Number.isFinite(pointsMultiplier) ? (
        <p className="px-3 py-3 text-sm sm:px-4">
          <span>
            {t(
              fixed
                ? "events.guard.firstSpawnPoints"
                : "events.guard.pointsMultiplier",
            )}
          </span>{" "}
          <strong>{fixed ? firstSpawnPoints : "×" + pointsMultiplier}</strong>
        </p>
      ) : null}
      {advanced && !hasAnalysis && (
        <p className="px-3 py-2 text-sm text-muted-foreground sm:px-4">
          {t("events.killDetail.multipliers.incomplete")}
        </p>
      )}
      {fixed ? null : eventConfig.scoringMode === "SIMPLE" ? (
        <p className="px-3 py-3 text-sm text-muted-foreground sm:px-4">
          {t("events.killDetail.multipliers.simpleMode")}
        </p>
      ) : (
        <ScoringRulesOverview
          scoringRules={eventConfig.scoringRules}
          highlightedRuleIds={highlightedRuleIds}
          t={t}
        />
      )}
    </BandSection>
  );
};
