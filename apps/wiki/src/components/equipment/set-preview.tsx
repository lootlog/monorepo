import { useFighterProfile } from "@/hooks/use-fighter-profile";
import { t } from "@/i18n/messages";
import type { EquipmentSet } from "@lootlog/domain/equipment-set";
import { EquipmentGrid } from "./equipment-grid";
import { SavedSetSlot } from "./saved-set-slot";
import { SetPreviewStats } from "./set-preview-stats";

export function SetPreview({ set }: { set: EquipmentSet }) {
  const { profile, wornItems } = useFighterProfile(set);

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
      <EquipmentGrid
        className="shrink-0"
        renderSlot={(slot) => (
          <SavedSetSlot slot={slot} worn={wornItems.get(slot.id)} />
        )}
      />
      <div className="@container w-full min-w-0 flex-1">
        {profile ? (
          <SetPreviewStats stats={profile.stats} />
        ) : (
          <p className="text-sm text-muted-foreground">
            {t("savedSets.noProfession")}
          </p>
        )}
      </div>
    </div>
  );
}
