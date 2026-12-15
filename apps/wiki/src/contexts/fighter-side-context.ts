import { createContext } from "react";
import type { FightSide } from "@/lib/fight/fight-run";

export const FighterSideContext = createContext<FightSide | null>(null);
