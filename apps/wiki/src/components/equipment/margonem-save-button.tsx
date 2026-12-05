import { encodeEquipmentSet } from "@lootlog/domain/equipment-set";
import {
  useSavedEquipmentSetMutations,
  useSavedEquipmentSets,
} from "@/hooks/use-saved-equipment-sets";
import { MargonemImportButton } from "./margonem-import-button";

export function MargonemSaveButton() {
  const { sets, limit } = useSavedEquipmentSets();
  const { create } = useSavedEquipmentSetMutations();

  return (
    <MargonemImportButton
      action="save"
      disabled={limit !== undefined && sets.length >= limit}
      onImport={async ({ character, set }) => {
        await create.mutateAsync({
          data: { name: character.nick, code: encodeEquipmentSet(set) },
        });
      }}
    />
  );
}
