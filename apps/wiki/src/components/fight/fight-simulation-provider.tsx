import { useNavigate } from "@tanstack/react-router";
import { type ReactNode, useEffect, useRef, useState } from "react";
import {
  encodeEquipmentSet,
  EQUIPMENT_SET_PARAM,
  OPPONENT_SET_PARAM,
} from "@lootlog/domain/equipment-set";
import { FightOpponentContext } from "@/contexts/fight-opponent-context";
import {
  type FightReplay,
  FightSimulationContext,
  type SimulatedFight,
} from "@/contexts/fight-simulation-context";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { fightBlocker, useFighterProfile } from "@/hooks/use-fighter-profile";
import { useSharedStoredState } from "@/hooks/use-shared-stored-state";
import { t } from "@/i18n/messages";
import { STORED_OPPONENT } from "@/lib/fight/fight-opponent";
import {
  DEFAULT_FIGHT_LIST_VIEW,
  type FightListView,
} from "@/lib/fight/fight-list";
import {
  DEFAULT_FIGHT_STARTER,
  DEFAULT_SIMULATION_RUNS,
  runFight,
  sampleFight,
} from "@/lib/fight/fight-run";
import { randomSeed } from "@/lib/fight/fight-random";
import { startFightScorer } from "@/lib/fight/fight-scorer";

const replayOf = (
  simulated: SimulatedFight,
  index: number,
): FightReplay | null => {
  const fight = simulated.summary.fights[index];

  return fight
    ? { index, sample: sampleFight(simulated.fighters, fight.seed) }
    : null;
};

export function FightSimulationProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const { set: mySet } = useEquipmentSet();
  const [opponentSet, updateOpponent] = useSharedStoredState(STORED_OPPONENT);
  const mine = useFighterProfile(mySet);
  const opponent = useFighterProfile(opponentSet);
  const [runs, setRuns] = useState(DEFAULT_SIMULATION_RUNS);
  const [levelAdvantage, setLevelAdvantage] = useState(true);
  const [starter, setStarter] = useState(DEFAULT_FIGHT_STARTER);
  const [progress, setProgress] = useState<number | null>(null);
  const [isLearning, setIsLearning] = useState(false);
  const [simulated, setSimulated] = useState<SimulatedFight | null>(null);
  const [view, setView] = useState<FightListView>(DEFAULT_FIGHT_LIST_VIEW);
  const [replay, setReplay] = useState<FightReplay | null>(null);
  const running = useRef<AbortController | null>(null);

  const sharedSets = {
    [EQUIPMENT_SET_PARAM]: encodeEquipmentSet(mySet),
    [OPPONENT_SET_PARAM]: encodeEquipmentSet(opponentSet),
  };

  const inputs = [...Object.values(sharedSets), levelAdvantage, starter].join(
    "|",
  );

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- stops the running simulation loop when the simulator unmounts
  useEffect(() => () => running.current?.abort(), []);

  const blocker = fightBlocker(mine, opponent);

  const fighters =
    blocker === null && mine.profile && opponent.profile
      ? {
          mine: mine.profile,
          opponent: opponent.profile,
          names: {
            mine: t("fightPage.myName"),
            opponent: t("fightPage.opponentName"),
          },
          levelAdvantage,
          starter,
        }
      : null;

  const simulate = async () => {
    if (!fighters) return;

    running.current?.abort();
    const controller = new AbortController();
    running.current = controller;
    void navigate({ to: "/simulator" });
    setProgress(0);

    const scorer = startFightScorer(controller.signal, setIsLearning);

    const fought = await runFight(fighters, {
      runs,
      seed: randomSeed(),
      signal: controller.signal,
      settle: scorer.settle,
      onProgress: setProgress,
    })
      .catch(() => null)
      .finally(scorer.close);

    if (running.current === controller) {
      running.current = null;
      setProgress(null);
    }

    if (!fought) return;

    const next = {
      ...fought,
      inputs,
      tactics: { mine: mySet.tactics, opponent: opponentSet.tactics },
    };

    setSimulated(next);
    setView(DEFAULT_FIGHT_LIST_VIEW);
    setReplay(replayOf(next, 0));
  };

  const selectFight = (index: number | undefined) => {
    if (simulated && index !== undefined) setReplay(replayOf(simulated, index));
  };

  return (
    <FightOpponentContext value={{ set: opponentSet, update: updateOpponent }}>
      <FightSimulationContext
        value={{
          mine,
          opponent,
          fighters,
          blocker,
          inputs,
          sharedSets,
          runs,
          setRuns,
          levelAdvantage,
          setLevelAdvantage,
          starter,
          setStarter,
          progress,
          isLearning,
          simulated,
          view,
          setView,
          replay,
          selectFight,
          simulate,
          cancel: () => running.current?.abort(),
        }}
      >
        {children}
      </FightSimulationContext>
    </FightOpponentContext>
  );
}
