import { createContext, useContext } from "react";
import type { BattleTactics } from "@lootlog/domain/battle-tactics";

export type TacticUsage = {
  readonly tactics: BattleTactics;
  readonly uses: ReadonlyMap<number, number>;
};

export const TacticUsageContext = createContext<TacticUsage | null>(null);

export const useTacticUsage = () => useContext(TacticUsageContext);
