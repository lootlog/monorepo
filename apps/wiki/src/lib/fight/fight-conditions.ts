import { type EquipmentSet, unequipSlot } from "@lootlog/domain/equipment-set";
import { pick } from "es-toolkit";
import {
  DEFAULT_FIGHT_STARTER,
  DEFAULT_SIMULATION_RUNS,
  FIGHT_STARTERS,
  type FightStarter,
  SIMULATION_RUN_OPTIONS,
} from "./fight-run";

export type FightConditionValues = {
  runs: number;
  starter: FightStarter;
  levelAdvantage: boolean;
  withoutBlessings: boolean;
};

export const FIGHT_RULE_KEYS = [
  "starter",
  "levelAdvantage",
  "withoutBlessings",
] as const;

export const fightRules = (conditions: FightConditionValues) =>
  pick(conditions, FIGHT_RULE_KEYS);

export const setForFight = (
  set: EquipmentSet,
  settings: Pick<FightConditionValues, "withoutBlessings">,
) => (settings.withoutBlessings ? unequipSlot(set, "blessing") : set);

export const DEFAULT_FIGHT_CONDITIONS: FightConditionValues = {
  runs: DEFAULT_SIMULATION_RUNS,
  starter: DEFAULT_FIGHT_STARTER,
  levelAdvantage: true,
  withoutBlessings: false,
};

export const validateFightConditions = (search: {
  runs?: unknown;
  starter?: unknown;
  levelAdvantage?: unknown;
  withoutBlessings?: unknown;
}): Partial<FightConditionValues> => ({
  runs:
    SIMULATION_RUN_OPTIONS.find((runs) => runs === Number(search.runs)) ??
    DEFAULT_FIGHT_CONDITIONS.runs,
  starter:
    FIGHT_STARTERS.find((starter) => starter === search.starter) ??
    DEFAULT_FIGHT_CONDITIONS.starter,
  levelAdvantage: search.levelAdvantage !== false,
  withoutBlessings: search.withoutBlessings === true,
});
