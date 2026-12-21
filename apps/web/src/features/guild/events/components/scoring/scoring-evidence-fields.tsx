import { useTranslation } from "react-i18next";
import {
  EVENT_SCORING_EVIDENCE_FACTORS,
  type EventScoringEvidence,
} from "@lootlog/domain/scoring";
import { EventSelect } from "../shared/event-select";

export function ScoringEvidenceFields({
  evidence,
  onChange,
}: {
  evidence: EventScoringEvidence;
  onChange: (value: EventScoringEvidence) => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="grid gap-3 sm:grid-cols-2 sm:*:row-span-2 sm:*:grid-rows-subgrid">
      {EVENT_SCORING_EVIDENCE_FACTORS.map((factor) => (
        <EventSelect
          key={factor}
          label={t(`events.scoring.factor.${factor}`)}
          values={["unknown", "true", "false"]}
          value={String(evidence[factor] ?? "unknown")}
          describe={(value) => t(`events.scoring.booleanValue.${value}`)}
          onChange={(value) => {
            const next = {
              ...evidence,
              [factor]: value === "unknown" ? null : value === "true",
            };

            if (factor === "winningFight" && next.winningFight)
              next.guardedWithoutFight = false;

            if (factor === "guardedWithoutFight" && next.guardedWithoutFight)
              next.winningFight = false;
            onChange(next);
          }}
        />
      ))}
    </div>
  );
}
