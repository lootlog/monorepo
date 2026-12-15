import { create } from "zustand";
import type { BattleTactics } from "@lootlog/domain/battle-tactics";
import { DEFAULT_FIGHT_LIST_VIEW, type FightListView } from "./fight-list";
import { randomSeed } from "./fight-random";
import {
  type Fighters,
  type FightSample,
  runFight,
  sampleFight,
} from "./fight-run";
import type { FightSummary } from "./fight-summary";
import { startFightScorer } from "./fight-scorer";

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
};

type FightSimulationRequest = {
  readonly fighters: Fighters;
  readonly runs: number;
  readonly inputs: string;
  readonly tactics: SimulatedFight["tactics"];
};

type FightSimulationState = {
  readonly running: FightRunning | null;
  readonly isLearning: boolean;
  readonly simulated: SimulatedFight | null;
  readonly view: FightListView;
  readonly replay: FightReplay | null;
  readonly start: (request: FightSimulationRequest) => Promise<void>;
  readonly cancel: () => void;
  readonly setView: (view: FightListView) => void;
  readonly selectFight: (index: number | undefined) => void;
};

const replayOf = (
  simulated: SimulatedFight,
  index: number,
): FightReplay | null => {
  const fight = simulated.summary.fights[index];

  return fight
    ? { index, sample: sampleFight(simulated.fighters, fight.seed) }
    : null;
};

let controller: AbortController | null = null;

export const useFightSimulationStore = create<FightSimulationState>()(
  (set, get) => ({
    running: null,
    isLearning: false,
    simulated: null,
    view: DEFAULT_FIGHT_LIST_VIEW,
    replay: null,
    start: async ({ fighters, runs, inputs, tactics }) => {
      controller?.abort();
      const current = new AbortController();

      controller = current;
      set({ running: { share: 0, startedAt: Date.now() } });

      const scorer = startFightScorer(current.signal, (isLearning) =>
        set({ isLearning }),
      );

      const fought = await runFight(fighters, {
        runs,
        signal: current.signal,
        settle: scorer.settle,
        tally: scorer.tally(randomSeed()),
        onProgress: (share) =>
          set(({ running }) => ({
            running:
              running && controller === current
                ? { ...running, share }
                : running,
          })),
      })
        .catch(() => null)
        .finally(scorer.close);

      if (controller !== current) return;

      controller = null;
      set({ running: null });

      if (!fought) return;

      const simulated = { ...fought, inputs, tactics };

      set({
        simulated,
        view: DEFAULT_FIGHT_LIST_VIEW,
        replay: replayOf(simulated, 0),
      });
    },
    cancel: () => controller?.abort(),
    setView: (view) => set({ view }),
    selectFight: (index) => {
      const { simulated } = get();

      if (simulated && index !== undefined) {
        set({ replay: replayOf(simulated, index) });
      }
    },
  }),
);
