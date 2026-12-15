import { use } from "react";
import type { UserEquipmentSetResponseDto } from "@lootlog/client/main";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { FighterSideContext } from "@/contexts/fighter-side-context";
import { renameFighter } from "@/lib/fight/fight-names";
import { decodeEquipmentSet } from "@lootlog/domain/equipment-set";

export const useLoadSavedSet = () => {
  const { replace } = useEquipmentSet();
  const side = use(FighterSideContext);

  return (saved: UserEquipmentSetResponseDto) => {
    replace(decodeEquipmentSet(saved.code));

    if (side) renameFighter(side, saved.name);
  };
};
