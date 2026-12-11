import { Footprints, Sword } from "lucide-react";
import { NORMAL_ATTACK, STEP_FORWARD } from "@lootlog/domain/battle-mastery";

export const BASIC_MASTERY_ACTIONS = [
  { action: NORMAL_ATTACK, name: "skills.mastery.normalAttack", icon: Sword },
  {
    action: STEP_FORWARD,
    name: "skills.mastery.stepForward",
    icon: Footprints,
  },
] as const;

export const basicMasteryAction = (action: number) =>
  BASIC_MASTERY_ACTIONS.find((candidate) => candidate.action === action);
