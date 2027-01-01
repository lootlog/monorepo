import { useQueryClient } from "@tanstack/react-query";
import { useNavigate, useRouter, useSearch } from "@tanstack/react-router";
import type { ReactNode } from "react";
import {
  encodeEquipmentSet,
  EQUIPMENT_SET_PARAM,
  OPPONENT_SET_PARAM,
} from "@lootlog/domain/equipment-set";
import { FightOpponentContext } from "@/contexts/fight-opponent-context";
import { FightSimulationContext } from "@/contexts/fight-simulation-context";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { fightBlocker, useFighterProfile } from "@/hooks/use-fighter-profile";
import { useSharedStoredState } from "@/hooks/use-shared-stored-state";
import { useFighterNames } from "@/lib/fight/fight-names";
import { STORED_OPPONENT } from "@/lib/fight/fight-opponent";
import {
  DEFAULT_FIGHT_CONDITIONS,
  type FightConditionValues,
  setForFight,
} from "@/lib/fight/fight-conditions";
import {
  cancelFightSimulation,
  setFightListView,
  useFightSimulationStore,
} from "@/lib/fight/fight-simulation-store";
import {
  selectSimulatedFight,
  startFightSimulation,
} from "@/lib/fight/fight-simulation-run";

export function FightSimulationProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const router = useRouter();
  const queryClient = useQueryClient();
  const search = useSearch({ from: "/simulator" });
  const { set: mySet } = useEquipmentSet();
  const [opponentSet, updateOpponent] = useSharedStoredState(STORED_OPPONENT);
  const names = useFighterNames();
  const simulation = useFightSimulationStore();

  const conditions = { ...DEFAULT_FIGHT_CONDITIONS, ...search };
  const { runs, levelAdvantage, starter, withoutBlessings } = conditions;
  const mine = useFighterProfile(setForFight(mySet, conditions));
  const opponent = useFighterProfile(setForFight(opponentSet, conditions));

  const sharedSets = {
    [EQUIPMENT_SET_PARAM]: encodeEquipmentSet(mySet),
    [OPPONENT_SET_PARAM]: encodeEquipmentSet(opponentSet),
  };

  const sharePath = router.buildLocation({
    to: "/simulator",
    search: conditions,
  }).href;

  const changeConditions = (change: Partial<FightConditionValues>) =>
    void navigate({
      to: ".",
      search: (current) => ({ ...current, ...change }),
      replace: true,
      resetScroll: false,
    });

  const inputs = [
    ...Object.values(sharedSets),
    levelAdvantage,
    starter,
    ...(withoutBlessings ? ["withoutBlessings"] : []),
  ].join("|");

  const blocker = fightBlocker(mine, opponent);

  const fighters =
    blocker === null && mine.profile && opponent.profile
      ? {
          mine: mine.profile,
          opponent: opponent.profile,
          names,
          levelAdvantage,
          starter,
        }
      : null;

  const simulate = () => {
    if (!fighters) return;

    void navigate({ to: "/simulator" });
    void startFightSimulation({
      queryClient,
      fighters,
      runs,
      inputs,
      tactics: { mine: mySet.tactics, opponent: opponentSet.tactics },
    });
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
          sharePath,
          conditions,
          changeConditions,
          running: simulation.running,
          isLearning: simulation.isLearning,
          simulated: simulation.simulated,
          isRestored: simulation.isRestored,
          view: simulation.view,
          setView: setFightListView,
          replay: simulation.replay,
          selectFight: selectSimulatedFight,
          simulate,
          cancel: cancelFightSimulation,
        }}
      >
        {children}
      </FightSimulationContext>
    </FightOpponentContext>
  );
}
