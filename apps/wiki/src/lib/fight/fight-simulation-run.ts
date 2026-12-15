import { DEFAULT_FIGHT_LIST_VIEW } from "./fight-list";
import { randomSeed } from "./fight-random";
import { type Fighters, runFight, sampleFight } from "./fight-run";
import { isShowing, notifyTool } from "@/lib/tool-notifications";
import { startFightScorer } from "./fight-scorer";
import {
  type FightReplay,
  type SimulatedFight,
  useFightSimulationStore,
} from "./fight-simulation-store";

type FightSimulationRequest = {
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

const isCurrent = (controller: AbortController) =>
  useFightSimulationStore.getState().running?.controller === controller;

export const startFightSimulation = async ({
  fighters,
  runs,
  inputs,
  tactics,
}: FightSimulationRequest) => {
  const { setState, getState } = useFightSimulationStore;

  getState().running?.controller.abort();

  const controller = new AbortController();

  setState({ running: { share: 0, startedAt: Date.now(), controller } });

  const scorer = startFightScorer(controller.signal, (isLearning) =>
    setState({ isLearning }),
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
};

export const selectSimulatedFight = (index: number | undefined) => {
  const { simulated } = useFightSimulationStore.getState();

  if (simulated && index !== undefined) {
    useFightSimulationStore.setState({ replay: replayOf(simulated, index) });
  }
};
