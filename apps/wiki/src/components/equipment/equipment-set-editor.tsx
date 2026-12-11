import { type ReactNode, useState } from "react";
import {
  type EquipEvent,
  EquipmentSetContext,
} from "@/contexts/equipment-set-context";
import {
  EMPTY_EQUIPMENT_SET,
  type EquipmentSet,
  equipItem,
  rankSkill,
  unequipSlot,
  upgradeSlot,
} from "@lootlog/domain/equipment-set";
import { findEquipmentSlot } from "@lootlog/domain/equipment-slots";
import { EMPTY_BATTLE_MASTERY } from "@lootlog/domain/battle-mastery";
import { EMPTY_BATTLE_TACTICS } from "@lootlog/domain/battle-tactics";
import { useSetCatalogItems } from "@/hooks/use-worn-items";

type EquipmentSetEditorProps = {
  set: EquipmentSet;
  update: (change: (current: EquipmentSet) => EquipmentSet) => void;
  children: ReactNode;
};

export function EquipmentSetEditor({
  set,
  update,
  children,
}: EquipmentSetEditorProps) {
  const { itemsById } = useSetCatalogItems(set);
  const [lastEquip, setLastEquip] = useState<EquipEvent | null>(null);

  return (
    <EquipmentSetContext
      value={{
        set,
        lastEquip,
        equip: (item, upgrade) => {
          const slot = findEquipmentSlot(item.type);

          if (slot) {
            setLastEquip((previous) => ({
              slotId: slot.id,
              serial: (previous?.serial ?? 0) + 1,
            }));
          }

          update((current) =>
            equipItem(
              current,
              item,
              upgrade,
              (itemId) => itemsById.get(itemId)?.type,
            ),
          );
        },
        upgrade: (slotId, upgrade) =>
          update((current) => upgradeSlot(current, slotId, upgrade)),
        unequip: (slotId) => update((current) => unequipSlot(current, slotId)),
        clear: () => update(() => EMPTY_EQUIPMENT_SET),
        replace: (next) => update(() => next),
        setCharacter: (character) =>
          update((current) =>
            character.profession === current.profession
              ? { ...current, ...character }
              : {
                  ...current,
                  ...character,
                  skills: {},
                  mastery: EMPTY_BATTLE_MASTERY,
                  tactics: EMPTY_BATTLE_TACTICS,
                },
          ),
        setSkillRank: (skillId, rank) =>
          update((current) => rankSkill(current, skillId, rank)),
        resetSkills: () => update((current) => ({ ...current, skills: {} })),
        changeMastery: (change) =>
          update((current) => ({
            ...current,
            mastery: change(current.mastery),
          })),
        changeTactics: (change) =>
          update((current) => ({
            ...current,
            tactics: change(current.tactics),
          })),
      }}
    >
      {children}
    </EquipmentSetContext>
  );
}
