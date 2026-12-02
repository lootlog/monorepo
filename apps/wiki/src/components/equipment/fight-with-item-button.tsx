import { Swords } from "lucide-react";
import type { CatalogItemDtoOutput } from "@lootlog/client/catalog";
import type { ItemUpgrade } from "@lootlog/domain/item-upgrade";
import { Button } from "@lootlog/ui/components/button";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { useFightWithItem } from "@/hooks/use-fight-with-item";
import { t } from "@/i18n/messages";
import { findEquipmentSlot } from "@lootlog/domain/equipment-slots";

export function FightWithItemButton({
  item,
  upgrade,
}: {
  item: CatalogItemDtoOutput;
  upgrade: ItemUpgrade;
}) {
  const { set } = useEquipmentSet();
  const fightWithItem = useFightWithItem();

  if (!findEquipmentSlot(item.type)) return null;

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() => void fightWithItem({ opponent: set, item, upgrade })}
    >
      <Swords aria-hidden="true" />
      {t("equipment.fightWithItem")}
    </Button>
  );
}
