import { createContext, useContext } from "react";
import type { BattleTactics } from "@lootlog/domain/battle-tactics";
import type { AiPolicy } from "@/lib/fight/fight-skills";

export type TacticUsage = {
  readonly tactics: BattleTactics;
  readonly uses: ReadonlyMap<number, number>;
  readonly policy?: AiPolicy;
};

export const TacticUsageContext = createContext<TacticUsage | null>(null);

export const useTacticUsage = () => useContext(TacticUsageContext);
