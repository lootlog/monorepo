import type {
  TacticCondition,
  TacticRule,
} from "@lootlog/domain/battle-tactics";
import { t } from "@/i18n/messages";

type SkillNames = readonly { id: number; name: string }[];

const targetName = (condition: TacticCondition) =>
  "enemy" in condition && condition.enemy
    ? t("skills.tactics.enemy")
    : t("skills.tactics.self");

const previousName = (skillId: number, skills?: SkillNames) =>
  skills?.find((skill) => skill.id === skillId)?.name ??
  t("skills.tactics.skillId", { id: skillId });

export const tacticConditionText = (
  condition: TacticCondition,
  skills?: SkillNames,
) => {
  const target = targetName(condition);

  switch (condition.kind) {
    case "previous":
      return t(
        `skills.tactics.chips.previous.${condition.active ? "on" : "off"}`,
        {
          target,
          skill: previousName(condition.skillId, skills),
        },
      );
    case "status":
      return t(
        `skills.tactics.chips.status.${condition.active ? "on" : "off"}`,
        {
          target,
          status: t(`skills.tactics.statuses.${condition.status}`),
        },
      );
    case "parity":
      return t("skills.tactics.chips.parity", {
        target,
        parity: condition.even
          ? t("skills.tactics.even")
          : t("skills.tactics.odd"),
      });
    case "compare":
      return t("skills.tactics.chips.compare", {
        target,
        resource: t(`skills.tactics.resources.${condition.resource}`),
        operator: condition.operator,
        amount: condition.amount,
        unit: condition.percent ? t("skills.tactics.percent") : "",
      });
    case "ownHp":
    case "enemyHp":
      return t(`skills.tactics.chips.${condition.kind}`, {
        comparison: condition.below ? "<" : "≥",
        percent: condition.percent,
      });
    case "combo":
    case "mana":
    case "energy":
      return t(`skills.tactics.chips.${condition.kind}`, {
        amount: condition.atLeast,
      });
    case "ownTurn":
      return t("skills.tactics.chips.ownTurn", { turn: condition.atMost });
    case "enemyProfession":
      return t("skills.tactics.chips.enemyProfession", {
        profession: t(`filters.professions.${condition.profession}`),
      });
    default:
      return t(
        `skills.tactics.chips.${condition.kind}.${condition.active ? "on" : "off"}`,
      );
  }
};

export const conditionsOf = ({ groups }: TacticRule, skills?: SkillNames) =>
  groups.length === 0
    ? t("skills.tactics.always")
    : groups
        .map((group) =>
          group
            .map((condition) => tacticConditionText(condition, skills))
            .join(` ${t("skills.tactics.and")} `),
        )
        .join(` ${t("skills.tactics.or").toLowerCase()} `);
