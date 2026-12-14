import { Footprints, Sword } from "lucide-react";
import { t } from "@/i18n/messages";
import { NORMAL_ATTACK, STEP_FORWARD } from "@lootlog/domain/battle-mastery";

const NORMAL_ATTACK_ACTION = {
  action: NORMAL_ATTACK,
  name: "skills.mastery.normalAttack",
  icon: Sword,
} as const;

export const ADDABLE_BASIC_ACTIONS = [NORMAL_ATTACK_ACTION] as const;

const BASIC_MASTERY_ACTIONS = [
  NORMAL_ATTACK_ACTION,
  {
    action: STEP_FORWARD,
    name: "skills.mastery.stepForward",
    icon: Footprints,
  },
] as const;

export const basicMasteryAction = (action: number) =>
  BASIC_MASTERY_ACTIONS.find((candidate) => candidate.action === action);

export const masteryActionName = (
  action: number,
  skillName: (skillId: number) => string | undefined,
) => {
  const basic = basicMasteryAction(action);

  return basic
    ? t(basic.name)
    : (skillName(action) ?? t("skills.mastery.unknown"));
};
