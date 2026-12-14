import { createContext, useContext } from "react";
import type { BattleTactics } from "@lootlog/domain/battle-tactics";
import type {
  FightBlocker,
  FighterReadiness,
} from "@/hooks/use-fighter-profile";
import type { FightListView } from "@/lib/fight/fight-list";
import type {
  FightSample,
  FightStarter,
  Fighters,
} from "@/lib/fight/fight-run";
import type { FightSummary } from "@/lib/fight/fight-summary";

export type SimulatedFight = {
  readonly fighters: Fighters;
  readonly inputs: string;
  readonly tactics: { mine: BattleTactics; opponent: BattleTactics };
  readonly summary: FightSummary;
};

export type FightReplay = {
  readonly index: number;
  readonly sample: FightSample;
};

type FightSimulation = {
  readonly mine: FighterReadiness;
  readonly opponent: FighterReadiness;
  readonly fighters: Fighters | null;
  readonly blocker: FightBlocker | null;
  readonly inputs: string;
  readonly sharedSets: Readonly<Record<string, string>>;
  readonly runs: number;
  readonly setRuns: (runs: number) => void;
  readonly levelAdvantage: boolean;
  readonly setLevelAdvantage: (levelAdvantage: boolean) => void;
  readonly starter: FightStarter;
  readonly setStarter: (starter: FightStarter) => void;
  readonly progress: number | null;
  readonly isLearning: boolean;
  readonly simulated: SimulatedFight | null;
  readonly view: FightListView;
  readonly setView: (view: FightListView) => void;
  readonly replay: FightReplay | null;
  readonly selectFight: (index: number | undefined) => void;
  readonly simulate: () => Promise<void>;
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
