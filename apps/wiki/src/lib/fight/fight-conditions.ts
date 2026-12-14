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
};

export const DEFAULT_FIGHT_CONDITIONS: FightConditionValues = {
  runs: DEFAULT_SIMULATION_RUNS,
  starter: DEFAULT_FIGHT_STARTER,
  levelAdvantage: true,
};

export const validateFightConditions = (search: {
  runs?: unknown;
  starter?: unknown;
  levelAdvantage?: unknown;
}): Partial<FightConditionValues> => ({
  runs:
    SIMULATION_RUN_OPTIONS.find((runs) => runs === Number(search.runs)) ??
    DEFAULT_FIGHT_CONDITIONS.runs,
  starter:
    FIGHT_STARTERS.find((starter) => starter === search.starter) ??
    DEFAULT_FIGHT_CONDITIONS.starter,
  levelAdvantage: search.levelAdvantage !== false,
});
