import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { useSetSummary } from "@/hooks/use-set-summary";
import { t } from "@/i18n/messages";
import { CharacterStatsWindow } from "./character-stats-window";
import { EmptyNotice } from "@/components/common/empty-notice";

export function EquipmentSetStats() {
  const { set } = useEquipmentSet();
  const { wornItems, skillBonuses, isLoaded } = useSetSummary();

  return (
    <div className="@container flex min-w-0 flex-col gap-3">
      {set.profession === null ? (
        <EmptyNotice>{t("character.noProfession")}</EmptyNotice>
      ) : (
        <CharacterStatsWindow
          profession={set.profession}
          level={set.level}
          wornItems={[...wornItems.values()]}
          skills={skillBonuses}
          isLoaded={isLoaded}
        />
      )}
    </div>
  );
}
