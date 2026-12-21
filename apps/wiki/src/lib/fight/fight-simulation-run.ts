import type { QueryClient } from "@tanstack/react-query";
import { practiceRivals } from "./practice-rivals";
import { DEFAULT_FIGHT_LIST_VIEW } from "./fight-list";
import { randomSeed } from "./fight-random";
import { type Fighters, runFight, sampleFight } from "./fight-run";
import { indexedDbStore } from "@/lib/indexed-db-store";
import { isShowing, notifyTool } from "@/lib/tool-notifications";
import { startFightScorer } from "./fight-scorer";
import {
  type FightReplay,
  type SimulatedFight,
  useFightSimulationStore,
} from "./fight-simulation-store";

type FightSimulationRequest = {
  readonly queryClient: QueryClient;
  readonly fighters: Fighters;
  readonly runs: number;
  readonly inputs: string;
  readonly tactics: SimulatedFight["tactics"];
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

const inStore = indexedDbStore({
  database: "lootlog-wiki-fight-simulation",
  store: "results",
  version: 1,
});

const LAST_RESULT = "last";

const ignoreStorageFailure = () => undefined;

const saveSimulatedFight = (simulated: SimulatedFight) =>
  void inStore("readwrite", (store) => store.put(simulated, LAST_RESULT)).catch(
    ignoreStorageFailure,
  );

const forgetSimulatedFight = () =>
  void inStore("readwrite", (store) => store.delete(LAST_RESULT)).catch(
    ignoreStorageFailure,
  );

const restoreSimulatedFight = async () => {
  const { getState, setState } = useFightSimulationStore;

  const stored = await inStore<SimulatedFight | undefined>(
    "readonly",
    (store) => store.get(LAST_RESULT),
  ).catch(() => undefined);

  const { simulated, running } = getState();

  if (stored && simulated === null && running === null) {
    try {
      setState({
        simulated: stored,
        view: DEFAULT_FIGHT_LIST_VIEW,
        replay: replayOf(stored, 0),
      });
    } catch {
      forgetSimulatedFight();
    }
  }

  setState({ isRestored: true });
};

if (typeof indexedDB !== "undefined") void restoreSimulatedFight();

const isCurrent = (controller: AbortController) =>
  useFightSimulationStore.getState().running?.controller === controller;

export const startFightSimulation = async ({
  queryClient,
  fighters,
  runs,
  inputs,
  tactics,
}: FightSimulationRequest) => {
  const { setState, getState } = useFightSimulationStore;

  getState().running?.controller.abort();

  const controller = new AbortController();

  setState({ running: { share: 0, startedAt: Date.now(), controller } });

  const scorer = startFightScorer(
    controller.signal,
    (isLearning) => setState({ isLearning }),
    practiceRivals(queryClient),
  );

  const fought = await runFight(fighters, {
    runs,
    signal: controller.signal,
    settle: scorer.settle,
    tally: scorer.tally(randomSeed()),
    onProgress: (share) =>
      setState(({ running }) => ({
        running:
          running?.controller === controller ? { ...running, share } : running,
      })),
  })
    .catch(() => null)
    .finally(scorer.close);

  if (!isCurrent(controller)) return;

  setState({ running: null });

  const isSeen = isShowing("/simulator");

  if (!fought) {
    if (!controller.signal.aborted) {
      notifyTool({ kind: "fight", status: "failed" }, { isSeen });
    }

    return;
  }

  const simulated = { ...fought, inputs, tactics };

  notifyTool(
    {
      kind: "fight",
      status: "done",
      winRate: fought.summary.winRate[0] ?? 0,
      runs: fought.summary.runs,
    },
    { isSeen },
  );

  setState({
    simulated,
    view: DEFAULT_FIGHT_LIST_VIEW,
    replay: replayOf(simulated, 0),
  });
  saveSimulatedFight(simulated);
};

export const selectSimulatedFight = (index: number | undefined) => {
  const { simulated } = useFightSimulationStore.getState();

  if (simulated && index !== undefined) {
    useFightSimulationStore.setState({ replay: replayOf(simulated, index) });
  }
};
