import { Link } from "@tanstack/react-router";
import { Swords, Trash2 } from "lucide-react";
import { Button } from "@lootlog/ui/components/button";
import { ShareLinkButton } from "@/components/common/share-link-button";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { t } from "@/i18n/messages";
import {
  encodeEquipmentSet,
  EQUIPMENT_SET_PARAM,
} from "@lootlog/domain/equipment-set";
import { MargonemImportButton } from "./margonem-import-button";
import { SavedSetsButton } from "./saved-sets-button";
import { Hint } from "@/components/common/hint";

export function EquipmentSetActions({
  compact = false,
}: {
  compact?: boolean;
}) {
  const { set, clear, replace } = useEquipmentSet();

  const isEmpty =
    Object.keys(set.items).length === 0 &&
    Object.keys(set.skills).length === 0 &&
    set.profession === null &&
    set.level === null;

  return (
    <>
      {compact ? null : (
        <Button
          variant="outline"
          size="sm"
          nativeButton={false}
          render={<Link to="/simulator" />}
        >
          <Swords aria-hidden="true" />
          {t("equipment.simulateFight")}
        </Button>
      )}
      <SavedSetsButton compact={compact} />
      <MargonemImportButton
        action="load"
        compact={compact}
        onImport={({ set: imported }) => replace(imported)}
      />
      <ShareLinkButton
        path="/set"
        params={{ [EQUIPMENT_SET_PARAM]: encodeEquipmentSet(set) }}
        compact={compact}
      />
      <Hint label={compact ? t("equipment.clear") : undefined}>
        <Button
          type="button"
          variant={compact ? "ghost" : "outline"}
          size={compact ? "icon-sm" : "sm"}
          aria-label={compact ? t("equipment.clear") : undefined}
          disabled={isEmpty}
          onClick={clear}
        >
          <Trash2 aria-hidden="true" />
          {compact ? null : t("equipment.clear")}
        </Button>
      </Hint>
    </>
  );
}
