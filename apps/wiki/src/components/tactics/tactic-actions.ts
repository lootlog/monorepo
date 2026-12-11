import type { LucideIcon } from "lucide-react";
import { t } from "@/i18n/messages";
import type { SkillDefinition } from "@/lib/skills/skill-tree";
import {
  BASIC_MASTERY_ACTIONS,
  basicMasteryAction,
} from "@/components/skills/basic-mastery-actions";

export type TacticAction = {
  readonly action: number;
  readonly name: string;
  readonly skill?: SkillDefinition;
  readonly icon?: LucideIcon;
};

export const tacticActionsOf = (
  learned: readonly SkillDefinition[],
): TacticAction[] => [
  ...BASIC_MASTERY_ACTIONS.map(({ action, name, icon }) => ({
    action,
    name: t(name),
    icon,
  })),
  ...learned.map((skill) => ({ action: skill.id, name: skill.name, skill })),
];

export const describeTacticAction = (
  action: number,
  tree: readonly SkillDefinition[],
): TacticAction => {
  const basic = basicMasteryAction(action);

  if (basic) return { action, name: t(basic.name), icon: basic.icon };

  const skill = tree.find((candidate) => candidate.id === action);

  return skill
    ? { action, name: skill.name, skill }
    : { action, name: t("skills.mastery.unknown") };
};
