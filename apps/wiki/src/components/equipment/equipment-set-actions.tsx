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

type EquipmentSetActionsProps = {
  layout: "dock" | "sidebar";
  className?: string;
};

export function EquipmentSetActions({
  layout,
  className,
}: EquipmentSetActionsProps) {
  const { set, clear, replace } = useEquipmentSet();
  const compact = layout === "dock";

  const isEmpty =
    Object.keys(set.items).length === 0 &&
    Object.keys(set.skills).length === 0 &&
    set.profession === null &&
    set.level === null;

  return (
    <>
      {compact ? (
        <>
          <SavedSetsButton compact />
          <MargonemImportButton
            action="load"
            compact
            onImport={({ set: imported }) => replace(imported)}
          />
        </>
      ) : (
        <Button
          variant="ghost"
          size="sm"
          className={className}
          nativeButton={false}
          render={<Link to="/simulator" />}
        >
          <Swords aria-hidden="true" />
          {t("equipment.simulateFight")}
        </Button>
      )}
      <ShareLinkButton
        path="/set"
        params={{ [EQUIPMENT_SET_PARAM]: encodeEquipmentSet(set) }}
        compact={compact}
        variant="ghost"
        className={className}
      />
      <Hint label={compact ? t("equipment.clear") : undefined}>
        <Button
          type="button"
          variant="ghost"
          size={compact ? "icon-sm" : "sm"}
          className={className}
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
