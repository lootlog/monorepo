import { MargonemImportButton } from "@/components/equipment/margonem-import-button";
import { SavedSetsButton } from "@/components/equipment/saved-sets-button";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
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
        onImport={({ set: imported }) => replace(imported)}
      />
      <ReferenceBuildButton compact={compact} className={className} />
    </>
  );
}
