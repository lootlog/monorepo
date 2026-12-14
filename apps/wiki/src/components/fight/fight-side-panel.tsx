import type { EquipmentSet } from "@lootlog/domain/equipment-set";
import { EquipmentSetEditor } from "@/components/equipment/equipment-set-editor";
import { SetItemPickerProvider } from "@/components/equipment/set-item-picker-provider";
import {
  type TacticUsage,
  TacticUsageContext,
} from "@/contexts/tactic-usage-context";
import {
  type Fighters,
  fightersFacing,
  type FightSide as FighterSide,
} from "@/lib/fight/fight-run";
import { FightSide } from "./fight-side";

type FightSidePanelProps = {
  side: FighterSide;
  opponentSet: EquipmentSet;
  updateOpponent: (update: (set: EquipmentSet) => EquipmentSet) => void;
  usage: TacticUsage | null;
  fighters: Fighters | null;
  inputs: string;
};

export function FightSidePanel({
  side,
  opponentSet,
  updateOpponent,
  usage,
  fighters,
  inputs,
}: FightSidePanelProps) {
  const content = (
    <TacticUsageContext value={usage}>
      <FightSide
        fighters={fighters ? fightersFacing(fighters, side) : null}
        inputs={inputs}
      />
    </TacticUsageContext>
  );

  return (
    <div className="pt-3">
      {side === "mine" ? (
        content
      ) : (
        <EquipmentSetEditor set={opponentSet} update={updateOpponent}>
          <SetItemPickerProvider>{content}</SetItemPickerProvider>
        </EquipmentSetEditor>
      )}
    </div>
  );
}
