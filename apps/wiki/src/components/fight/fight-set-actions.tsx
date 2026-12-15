import { MargonemImportButton } from "@/components/equipment/margonem-import-button";
import { SavedSetsButton } from "@/components/equipment/saved-sets-button";
import { use } from "react";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { FighterSideContext } from "@/contexts/fighter-side-context";
import { renameFighter } from "@/lib/fight/fight-names";
import { ReferenceBuildButton } from "./reference-build-button";

type FightSetActionsProps = {
  compact?: boolean;
  className?: string;
};

export function FightSetActions({
  compact = false,
  className,
}: FightSetActionsProps) {
  const { replace } = useEquipmentSet();
  const side = use(FighterSideContext);

  return (
    <>
      <SavedSetsButton
        compact={compact}
        variant="ghost"
        className={className}
      />
      <MargonemImportButton
        action="load"
        compact={compact}
        variant="ghost"
        className={className}
        onImport={({ name, set: imported }) => {
          replace(imported);

          if (side) renameFighter(side, name);
        }}
      />
      <ReferenceBuildButton compact={compact} className={className} />
    </>
  );
}
