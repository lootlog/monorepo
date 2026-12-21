import { Droplets, HeartPulse, Hourglass, Sparkles } from "lucide-react";
import {
  TACTIC_CONDITION_KINDS,
  type TacticConditionKind,
} from "@lootlog/domain/battle-tactics";

const CATEGORY_KEYS = ["vitals", "resources", "effects", "turn"] as const;

type TacticCategoryKey = (typeof CATEGORY_KEYS)[number];

const CATEGORY_OF: Record<TacticConditionKind, TacticCategoryKey> = {
  previous: "turn",
  parity: "turn",
  status: "effects",
  compare: "resources",
  ownHp: "vitals",
  enemyHp: "vitals",
  combo: "vitals",
  mana: "resources",
  energy: "resources",
  skillBuff: "effects",
  skillDebuff: "effects",
  enemyPoisoned: "effects",
  ownDamageOverTime: "effects",
  enemyAbsorb: "effects",
  ownTurn: "turn",
  enemyInMelee: "turn",
  enemyProfession: "turn",
};

const LOOKS = {
  vitals: {
    icon: HeartPulse,
    tone: "bg-signal-alert/12 text-signal-alert ring-signal-alert/30",
  },
  resources: {
    icon: Droplets,
    tone: "bg-signal-live/12 text-signal-live ring-signal-live/30",
  },
  effects: {
    icon: Sparkles,
    tone: "bg-signal-ready/12 text-signal-ready ring-signal-ready/30",
  },
  turn: {
    icon: Hourglass,
    tone: "bg-signal-timer/12 text-signal-timer ring-signal-timer/30",
  },
} as const;

export const TACTIC_CONDITION_CATEGORIES = CATEGORY_KEYS.map((key) => ({
  key,
  ...LOOKS[key],
  kinds: TACTIC_CONDITION_KINDS.filter((kind) => CATEGORY_OF[kind] === key),
}));

export const conditionLook = (kind: TacticConditionKind) =>
  LOOKS[CATEGORY_OF[kind]];
