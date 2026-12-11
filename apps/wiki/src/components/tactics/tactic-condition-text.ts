import type { TacticCondition } from "@lootlog/domain/battle-tactics";
import { t } from "@/i18n/messages";

export const tacticConditionText = (condition: TacticCondition) => {
  switch (condition.kind) {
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
