import { SectionCard } from "@lootlog/ui/components/section-card";
import { SectionCardContent } from "@lootlog/ui/components/section-card-content";
import { SectionCardHeader } from "@lootlog/ui/components/section-card-header";
import { t } from "@/i18n/messages";
import { EquipmentSetStats } from "./equipment-set-stats";

export function EquipmentSetStatsSection() {
  return (
    <SectionCard variant="band" aria-labelledby="equipment-set-stats">
      <SectionCardHeader
        variant="band"
        id="equipment-set-stats"
        title={t("setPage.statsTab")}
      />
      <SectionCardContent variant="band">
        <EquipmentSetStats />
      </SectionCardContent>
    </SectionCard>
  );
}
