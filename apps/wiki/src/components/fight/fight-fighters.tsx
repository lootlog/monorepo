import { SectionCard } from "@lootlog/ui/components/section-card";
import { EquipmentSetEditor } from "@/components/equipment/equipment-set-editor";
import { SetItemPickerProvider } from "@/components/equipment/set-item-picker-provider";
import { t } from "@/i18n/messages";
import { useFightOpponent } from "@/contexts/fight-opponent-context";
import {
  BuildSlotLockContext,
  type BuildSlotLocks,
} from "@/contexts/build-slot-lock-context";
import type { FightSide } from "@/lib/fight/fight-run";
import { FightFighter } from "./fight-fighter";

type FightFightersProps = {
  slotLocks?: { side: FightSide; locks: BuildSlotLocks };
};

export function FightFighters({ slotLocks }: FightFightersProps) {
  const opponent = useFightOpponent();

  return (
    <SectionCard
      variant="band"
      aria-label={t("fightPage.fightersTitle")}
      className="@container"
    >
      <div className="grid min-w-0 divide-y divide-border/70 @3xl:grid-cols-2 @3xl:divide-x @3xl:divide-y-0">
        <BuildSlotLockContext
          value={slotLocks?.side === "mine" ? slotLocks.locks : null}
        >
          <FightFighter name={t("fightPage.myName")} side="mine" />
        </BuildSlotLockContext>
        <EquipmentSetEditor set={opponent.set} update={opponent.update}>
          <SetItemPickerProvider>
            <BuildSlotLockContext
              value={slotLocks?.side === "opponent" ? slotLocks.locks : null}
            >
              <FightFighter
                name={t("fightPage.opponentName")}
                side="opponent"
              />
            </BuildSlotLockContext>
          </SetItemPickerProvider>
        </EquipmentSetEditor>
      </div>
    </SectionCard>
  );
}
