import { formatPoints } from "../../utils/format-points";
import { Badge } from "@lootlog/ui/components/badge";
import { cn } from "cn";
import { useTranslation } from "react-i18next";
import type { evaluateEventScoring } from "../../utils/scoring-applied-rules";
import {
  SCORING_ACTION_TONE,
  SCORING_TONE_BADGE_VARIANT,
  SCORING_TONE_TEXT_CLASS,
} from "../../utils/scoring-tone";

export function ScoringSimulatorResults({
  result,
  hardCapPoints,
}: {
  result: ReturnType<typeof evaluateEventScoring>;
  hardCapPoints: number;
}) {
  const { t } = useTranslation();
  const isCapped = result.basePoints + result.bonusPoints > hardCapPoints;

  return (
    <section className="min-w-0">
      <h3 className="mb-2 text-sm font-semibold">
        {t("events.scoring.simulator.results")}
      </h3>
      <dl className="grid grid-cols-3 gap-3 wrap-anywhere">
        <div>
          <dt className="text-xs text-muted-foreground">
            {t("events.scoring.simulator.base")}
          </dt>
          <dd className="text-base font-semibold tabular-nums">
            {formatPoints(result.basePoints)}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">
            {t("events.scoring.simulator.bonus")}
          </dt>
          <dd
            className={cn(
              "text-base font-semibold tabular-nums",
              SCORING_TONE_TEXT_CLASS.bonus,
            )}
          >
            {formatPoints(result.bonusPoints)}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">
            {t("events.scoring.simulator.total")}
          </dt>
          <dd
            className={cn(
              "text-base font-semibold tabular-nums",
              isCapped && SCORING_TONE_TEXT_CLASS.adjusted,
            )}
          >
            {formatPoints(result.totalPoints)}
            {isCapped && (
              <span className="ml-1 text-xs font-normal">
                {t("events.scoring.simulator.capped")}
              </span>
            )}
          </dd>
        </div>
      </dl>

      {result.appliedRules.length > 0 ? (
        <div className="mt-2 pt-2 border-t border-border/40">
          <p className="text-xs text-muted-foreground mb-1">
            {t("events.scoring.simulator.firedRules")}:
          </p>
          <div className="flex flex-wrap gap-1">
            {result.appliedRules.map((rule) => (
              <Badge
                key={rule.ruleId}
                variant={
                  SCORING_TONE_BADGE_VARIANT[
                    SCORING_ACTION_TONE[rule.actionType]
                  ]
                }
                size="sm"
                className="h-auto min-h-5 max-w-full flex-wrap wrap-anywhere font-normal"
              >
                {rule.ruleName ?? rule.ruleId}
                {rule.actionType !== "ZERO_BASE" && (
                  <span className="ml-1 tabular-nums">
                    {rule.actionType === "SET_BASE" ? "=" : "+"}
                    {formatPoints(rule.points)}
                  </span>
                )}
                {rule.actionType === "ZERO_BASE" && (
                  <span className="ml-1">= 0</span>
                )}
              </Badge>
            ))}
          </div>
        </div>
      ) : (
        <p className="mt-2 pt-2 border-t border-border/40 text-xs text-muted-foreground">
          {t("events.scoring.simulator.noRulesFired")}
        </p>
      )}
    </section>
  );
}
