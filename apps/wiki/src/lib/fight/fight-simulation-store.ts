import { create } from "zustand";
import type { BattleTactics } from "@lootlog/domain/battle-tactics";
import { DEFAULT_FIGHT_LIST_VIEW, type FightListView } from "./fight-list";
import type { Fighters, FightSample } from "./fight-run";
import type { FightSummary } from "./fight-summary";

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

export type FightRunning = {
  readonly share: number;
  readonly startedAt: number;
  readonly controller: AbortController;
};

type FightSimulationState = {
  readonly running: FightRunning | null;
  readonly isLearning: boolean;
  readonly simulated: SimulatedFight | null;
  readonly view: FightListView;
  readonly replay: FightReplay | null;
  readonly isRestored: boolean;
};

export const useFightSimulationStore = create<FightSimulationState>()(() => ({
  running: null,
  isLearning: false,
  simulated: null,
  view: DEFAULT_FIGHT_LIST_VIEW,
  replay: null,
  isRestored: false,
}));

export const setFightListView = (view: FightListView) =>
  useFightSimulationStore.setState({ view });

export const cancelFightSimulation = () =>
  useFightSimulationStore.getState().running?.controller.abort();
