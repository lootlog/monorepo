import { createContext, useContext } from "react";
import type {
  FightBlocker,
  FighterReadiness,
} from "@/hooks/use-fighter-profile";
import type { FightConditionValues } from "@/lib/fight/fight-conditions";
import type { FightListView } from "@/lib/fight/fight-list";
import type { Fighters } from "@/lib/fight/fight-run";
import type {
  FightReplay,
  FightRunning,
  SimulatedFight,
} from "@/lib/fight/fight-simulation-store";

type FightSimulation = {
  readonly mine: FighterReadiness;
  readonly opponent: FighterReadiness;
  readonly fighters: Fighters | null;
  readonly blocker: FightBlocker | null;
  readonly inputs: string;
  readonly sharedSets: Readonly<Record<string, string>>;
  readonly sharePath: string;
  readonly conditions: FightConditionValues;
  readonly changeConditions: (change: Partial<FightConditionValues>) => void;
  readonly running: FightRunning | null;
  readonly isLearning: boolean;
  readonly simulated: SimulatedFight | null;
  readonly isRestored: boolean;
  readonly view: FightListView;
  readonly setView: (view: FightListView) => void;
  readonly replay: FightReplay | null;
  readonly selectFight: (index: number | undefined) => void;
  readonly simulate: () => void;
  readonly cancel: () => void;
};

export const FightSimulationContext = createContext<FightSimulation | null>(
  null,
);

export const useFightSimulation = () => {
  const value = useContext(FightSimulationContext);

  if (!value) {
    throw new Error("useFightSimulation needs a FightSimulationProvider.");
  }

  return value;
};
