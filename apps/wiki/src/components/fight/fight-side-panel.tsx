import type { ReactNode } from "react";
import { EquipmentSetEditor } from "@/components/equipment/equipment-set-editor";
import { SetItemPickerProvider } from "@/components/equipment/set-item-picker-provider";
import { useFightOpponent } from "@/contexts/fight-opponent-context";
import { useFightSimulation } from "@/contexts/fight-simulation-context";
import { TacticUsageContext } from "@/contexts/tactic-usage-context";
import type { FightSide as FighterSide } from "@/lib/fight/fight-run";
import { FightSide } from "./fight-side";

const FIGHT_TEAMS = { mine: 0, opponent: 1 } as const;

type FightSidePanelProps = {
  side: FighterSide;
  children: ReactNode;
};

export function FightSidePanel({ side, children }: FightSidePanelProps) {
  const opponent = useFightOpponent();
  const { simulated } = useFightSimulation();

  const usage = simulated
    ? {
        tactics: simulated.tactics[side],
        policy: simulated.fighters[side].tactics.policy,
        uses:
          simulated.summary.fighters[FIGHT_TEAMS[side]]?.averageRuleUses ??
          new Map(),
      }
    : null;

  const content = (
    <TacticUsageContext value={usage}>
      <FightSide side={side}>{children}</FightSide>
    </TacticUsageContext>
  );

  return (
    <div className="pt-3">
      {side === "mine" ? (
        content
      ) : (
        <EquipmentSetEditor set={opponent.set} update={opponent.update}>
          <SetItemPickerProvider>{content}</SetItemPickerProvider>
        </EquipmentSetEditor>
      )}
    </div>
  );
}
