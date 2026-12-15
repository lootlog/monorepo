import { SectionCard } from "@lootlog/ui/components/section-card";
import { EquipmentSetEditor } from "@/components/equipment/equipment-set-editor";
import { SetItemPickerProvider } from "@/components/equipment/set-item-picker-provider";
import { t } from "@/i18n/messages";
import { useFightOpponent } from "@/contexts/fight-opponent-context";
import { FightFighter } from "./fight-fighter";

export function FightFighters() {
  const opponent = useFightOpponent();

  return (
    <SectionCard
      variant="band"
      aria-label={t("fightPage.fightersTitle")}
      className="@container"
    >
      <div className="grid min-w-0 divide-y divide-border/70 @3xl:grid-cols-2 @3xl:divide-x @3xl:divide-y-0">
        <FightFighter name={t("fightPage.myName")} side="mine" />
        <EquipmentSetEditor set={opponent.set} update={opponent.update}>
          <SetItemPickerProvider>
            <FightFighter name={t("fightPage.opponentName")} side="opponent" />
          </SetItemPickerProvider>
        </EquipmentSetEditor>
      </div>
    </SectionCard>
  );
}
