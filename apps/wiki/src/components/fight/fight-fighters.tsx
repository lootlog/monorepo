import { BATTLE_TEXT_COLORS } from "@lootlog/battle-ui/lib/battle-color-palette";
import { SectionCard } from "@lootlog/ui/components/section-card";
import { SectionCardContent } from "@lootlog/ui/components/section-card-content";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import { EquipmentSetEditor } from "@/components/equipment/equipment-set-editor";
import { t } from "@/i18n/messages";
import type { EquipmentSet } from "@lootlog/domain/equipment-set";
import { FightFighter } from "./fight-fighter";

type FightFightersProps = {
  opponentSet: EquipmentSet;
  updateOpponent: (update: (set: EquipmentSet) => EquipmentSet) => void;
  onEdit: (side: "mine" | "opponent") => void;
};

export function FightFighters({
  opponentSet,
  updateOpponent,
  onEdit,
}: FightFightersProps) {
  return (
    <SectionCard aria-labelledby="fight-fighters" className="@container">
      <SectionCardHeader
        id="fight-fighters"
        title={t("fightPage.fightersTitle")}
      />
      <SectionCardContent className="grid gap-4 @3xl:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] @3xl:gap-6">
        <FightFighter
          name={t("fightPage.myName")}
          nameClassName={BATTLE_TEXT_COLORS.team.friendly}
          side="mine"
          onEdit={() => onEdit("mine")}
        />
        <div
          aria-hidden="true"
          className="h-px bg-border/70 @3xl:h-auto @3xl:w-px"
        />
        <EquipmentSetEditor set={opponentSet} update={updateOpponent}>
          <FightFighter
            name={t("fightPage.opponentName")}
            nameClassName={BATTLE_TEXT_COLORS.team.enemy}
            side="opponent"
            onEdit={() => onEdit("opponent")}
          />
        </EquipmentSetEditor>
      </SectionCardContent>
    </SectionCard>
  );
}
