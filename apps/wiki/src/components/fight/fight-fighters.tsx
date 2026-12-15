import { BATTLE_TEXT_COLORS } from "@lootlog/battle-ui/lib/battle-color-palette";
import { SectionCard } from "@lootlog/ui/components/section-card";
import { SectionCardContent } from "@lootlog/ui/components/section-card-content";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import { EquipmentSetEditor } from "@/components/equipment/equipment-set-editor";
import { t } from "@/i18n/messages";
import { useFightOpponent } from "@/contexts/fight-opponent-context";
import { FightFighter } from "./fight-fighter";

type FightFightersProps = {
  status?: string;
};

export function FightFighters({ status }: FightFightersProps) {
  const opponent = useFightOpponent();

  return (
    <SectionCard
      variant="band"
      aria-labelledby="fight-fighters"
      className="@container"
    >
      <SectionCardHeader
        variant="band"
        id="fight-fighters"
        title={t("fightPage.fightersTitle")}
        actions={
          status ? (
            <p
              aria-live="polite"
              className="text-xs text-pretty text-muted-foreground min-[100rem]:hidden"
            >
              {status}
            </p>
          ) : null
        }
      />
      <SectionCardContent
        variant="band"
        className="grid gap-4 @3xl:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] @3xl:gap-6"
      >
        <FightFighter
          name={t("fightPage.myName")}
          nameClassName={BATTLE_TEXT_COLORS.team.friendly}
          side="mine"
        />
        <div
          aria-hidden="true"
          className="h-px bg-border/70 @3xl:h-auto @3xl:w-px"
        />
        <EquipmentSetEditor set={opponent.set} update={opponent.update}>
          <FightFighter
            name={t("fightPage.opponentName")}
            nameClassName={BATTLE_TEXT_COLORS.team.enemy}
            side="opponent"
          />
        </EquipmentSetEditor>
      </SectionCardContent>
    </SectionCard>
  );
}
