import { createContext, useContext } from "react";
import type { EquipmentSet } from "@lootlog/domain/equipment-set";

type FightOpponent = {
  readonly set: EquipmentSet;
  readonly update: (update: (set: EquipmentSet) => EquipmentSet) => void;
};

export const FightOpponentContext = createContext<FightOpponent | null>(null);

export const useFightOpponent = () => {
  const value = useContext(FightOpponentContext);

  if (!value) {
    throw new Error("useFightOpponent needs a FightSimulationProvider.");
  }

  return value;
};
