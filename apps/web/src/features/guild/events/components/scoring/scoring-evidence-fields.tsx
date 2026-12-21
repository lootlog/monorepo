import { useId } from "react";
import { useTranslation } from "react-i18next";
import {
  EVENT_SCORING_EVIDENCE_FACTORS,
  type EventScoringEvidence,
} from "@lootlog/domain/scoring";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@lootlog/ui/components/select";
import { ScoringField } from "./scoring-field";

export function ScoringEvidenceFields({
  evidence,
  onChange,
}: {
  evidence: EventScoringEvidence;
  onChange: (value: EventScoringEvidence) => void;
}) {
  const id = useId();
  const { t } = useTranslation();

  const items = [
    { value: "unknown", label: t("events.scoring.booleanValue.unknown") },
    { value: "true", label: t("events.scoring.booleanValue.true") },
    { value: "false", label: t("events.scoring.booleanValue.false") },
  ];

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {EVENT_SCORING_EVIDENCE_FACTORS.map((factor) => (
        <ScoringField
          key={factor}
          label={t(`events.scoring.factor.${factor}`)}
          htmlFor={`${id}-${factor}`}
        >
          <Select
            items={items}
            value={String(evidence[factor] ?? "unknown")}
            onValueChange={(value) => {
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
          >
            <SelectTrigger id={`${id}-${factor}`} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {items.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </ScoringField>
      ))}
    </div>
  );
}
