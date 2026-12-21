import {
  PROFESSION_SHORTNAMES,
  type ProfessionShortname,
} from "@lootlog/domain/profession";
import {
  TACTIC_OPERATORS,
  TACTIC_RESOURCES,
  TACTIC_STATUSES,
  supportsTacticPercent,
  type TacticCondition,
} from "@lootlog/domain/battle-tactics";
import { t } from "@/i18n/messages";
import { TacticPreviousSkill } from "./tactic-previous-skill";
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

const TARGETS = [
  { value: "self", label: t("skills.tactics.self") },
  { value: "enemy", label: t("skills.tactics.enemy") },
];

const PARITIES = [
  { value: "even", label: t("skills.tactics.even") },
  { value: "odd", label: t("skills.tactics.odd") },
];

const UNITS = [
  { value: "points", label: t("skills.tactics.points") },
  { value: "percent", label: t("skills.tactics.percent") },
];

const USES = [
  { value: "active", label: t("skills.tactics.used") },
  { value: "inactive", label: t("skills.tactics.unusedSkill") },
];

const RESOURCES = TACTIC_RESOURCES.map((value) => ({
  value,
  label: t(`skills.tactics.resources.${value}`),
}));

const STATUSES = TACTIC_STATUSES.map((value) => ({
  value,
  label: t(`skills.tactics.statuses.${value}`),
}));

const OPERATORS = TACTIC_OPERATORS.map((value) => ({ value, label: value }));

const MAX_AMOUNT = 9999;

const PERCENT_MAX = 100;

export function TacticConditionField({
  condition,
  onChange,
}: TacticConditionFieldProps) {
  const name = t(`skills.tactics.conditions.${condition.kind}`);

  const editor = () => {
    switch (condition.kind) {
      case "previous":
        return (
          <TacticPreviousSkill
            skillId={condition.skillId}
            onChange={(skillId) => onChange({ ...condition, skillId })}
          />
        );
      case "status":
        return (
          <TacticSelect
            options={STATUSES}
            label={name}
            value={condition.status}
            onChange={(value) => {
              const status = TACTIC_STATUSES.find((entry) => entry === value);

              if (status) onChange({ ...condition, status });
            }}
          />
        );
      case "parity":
        return (
          <TacticSelect
            options={PARITIES}
            label={name}
            value={condition.even ? "even" : "odd"}
            onChange={(value) =>
              onChange({ ...condition, even: value === "even" })
            }
          />
        );
      case "compare":
        return (
          <>
            <TacticSelect
              options={RESOURCES}
              label={t("skills.tactics.resource")}
              value={condition.resource}
              onChange={(value) => {
                const resource = TACTIC_RESOURCES.find(
                  (entry) => entry === value,
                );

                if (resource)
                  onChange({
                    ...condition,
                    resource,
                    percent:
                      condition.percent && supportsTacticPercent(resource),
                  });
              }}
            />
            <TacticSelect
              options={OPERATORS}
              label={t("skills.tactics.comparison", { condition: name })}
              value={condition.operator}
              onChange={(value) => {
                const operator = TACTIC_OPERATORS.find(
                  (entry) => entry === value,
                );

                if (operator) onChange({ ...condition, operator });
              }}
            />
            <TacticAmountInput
              value={condition.amount}
              max={condition.percent ? PERCENT_MAX : 999999}
              label={t("skills.tactics.value", { condition: name })}
              onChange={(amount) => onChange({ ...condition, amount })}
            />
            {supportsTacticPercent(condition.resource) ? (
              <TacticSelect
                options={UNITS}
                label={t("skills.tactics.unit")}
                value={condition.percent ? "percent" : "points"}
                onChange={(value) => {
                  const percent = value === "percent";
                  onChange({
                    ...condition,
                    percent,
                    amount: percent
                      ? Math.min(condition.amount, PERCENT_MAX)
                      : condition.amount,
                  });
                }}
              />
            ) : null}
          </>
        );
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
        return null;
    }
  };

  return (
    <div className="flex max-w-72 flex-wrap items-center gap-1.5">
      <span className="text-sm">{name}</span>
      {"enemy" in condition ? (
        <TacticSelect
          options={TARGETS}
          value={condition.enemy ? "enemy" : "self"}
          label={t("skills.tactics.target")}
          onChange={(value) =>
            onChange({ ...condition, enemy: value === "enemy" })
          }
        />
      ) : null}
      {editor()}
      {"active" in condition ? (
        <TacticSelect
          value={condition.active ? "active" : "inactive"}
          options={condition.kind === "previous" ? USES : STATES}
          label={t("skills.tactics.state", { condition: name })}
          onChange={(value) =>
            onChange({ ...condition, active: value === "active" })
          }
        />
      ) : null}
    </div>
  );
}
