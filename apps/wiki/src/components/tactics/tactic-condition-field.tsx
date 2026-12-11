import {
  PROFESSION_SHORTNAMES,
  type ProfessionShortname,
} from "@lootlog/domain/profession";
import type { TacticCondition } from "@lootlog/domain/battle-tactics";
import { t } from "@/i18n/messages";
import { TacticAmountInput } from "./tactic-amount-input";
import { TacticSelect } from "./tactic-select";

type TacticConditionFieldProps = {
  condition: TacticCondition;
  onChange: (condition: TacticCondition) => void;
};

const COMPARISONS = [
  { value: "below", label: t("skills.tactics.below") },
  { value: "atLeast", label: t("skills.tactics.atLeast") },
];

const STATES = [
  { value: "active", label: t("skills.tactics.active") },
  { value: "inactive", label: t("skills.tactics.inactive") },
];

const PROFESSIONS = PROFESSION_SHORTNAMES.map((value) => ({
  value,
  label: t(`filters.professions.${value}`),
}));

const MAX_AMOUNT = 9999;

const PERCENT_MAX = 100;

export function TacticConditionField({
  condition,
  onChange,
}: TacticConditionFieldProps) {
  const name = t(`skills.tactics.conditions.${condition.kind}`);

  const editor = () => {
    switch (condition.kind) {
      case "ownHp":
      case "enemyHp":
        return (
          <>
            <TacticSelect
              value={condition.below ? "below" : "atLeast"}
              options={COMPARISONS}
              label={t("skills.tactics.comparison", { condition: name })}
              onChange={(value) =>
                onChange({ ...condition, below: value === "below" })
              }
            />
            <span className="inline-flex items-center gap-1.5">
              <TacticAmountInput
                value={condition.percent}
                max={PERCENT_MAX}
                label={t("skills.tactics.value", { condition: name })}
                onChange={(percent) => onChange({ ...condition, percent })}
              />
              <span className="text-xs text-muted-foreground">
                {t("skills.tactics.percent")}
              </span>
            </span>
          </>
        );
      case "combo":
      case "mana":
      case "energy":
        return (
          <TacticAmountInput
            value={condition.atLeast}
            max={MAX_AMOUNT}
            label={t("skills.tactics.value", { condition: name })}
            onChange={(atLeast) => onChange({ ...condition, atLeast })}
          />
        );
      case "ownTurn":
        return (
          <TacticAmountInput
            value={condition.atMost}
            max={MAX_AMOUNT}
            label={t("skills.tactics.value", { condition: name })}
            onChange={(atMost) => onChange({ ...condition, atMost })}
          />
        );
      case "enemyProfession":
        return (
          <TacticSelect
            value={condition.profession}
            options={PROFESSIONS}
            label={t("skills.tactics.value", { condition: name })}
            onChange={(value) => {
              const profession = PROFESSION_SHORTNAMES.find(
                (candidate): candidate is ProfessionShortname =>
                  candidate === value,
              );

              if (profession) onChange({ ...condition, profession });
            }}
          />
        );
      default:
        return (
          <TacticSelect
            value={condition.active ? "active" : "inactive"}
            options={STATES}
            label={t("skills.tactics.state", { condition: name })}
            onChange={(value) =>
              onChange({ ...condition, active: value === "active" })
            }
          />
        );
    }
  };

  return (
    <div className="flex max-w-72 flex-wrap items-center gap-1.5">
      <span className="text-sm">{name}</span>
      {editor()}
    </div>
  );
}
