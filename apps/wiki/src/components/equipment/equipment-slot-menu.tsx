import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@lootlog/ui/components/context-menu";
import { EquipmentReforgeMenu } from "@/components/equipment/equipment-reforge-menu";
import { EquipmentSlotLockItems } from "@/components/equipment/equipment-slot-lock-items";
import { EquipmentSocketMenu } from "@/components/equipment/equipment-socket-menu";
import { EquipmentUpgradeMenu } from "@/components/equipment/equipment-upgrade-menu";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { useSetItemPicker } from "@/contexts/set-item-picker-context";
import type { WornItem } from "@/hooks/use-worn-items";
import { t } from "@/i18n/messages";
import { itemPageLink } from "@/lib/catalog-links";
import type { EquipmentSlotId } from "@lootlog/domain/equipment-slots";
import { isUpgradable } from "@lootlog/domain/item-upgrade";

type EquipmentSlotMenuProps = {
  slotId: EquipmentSlotId;
  worn: WornItem;
  className: string;
  children: ReactNode;
};

export function EquipmentSlotMenu({
  slotId,
  worn,
  className,
  children,
}: EquipmentSlotMenuProps) {
  const { unequip } = useEquipmentSet();
  const { pickItem } = useSetItemPicker();
  const { item } = worn;

  return (
    <ContextMenu>
      <ContextMenuTrigger render={<div className={className} />}>
        {children}
      </ContextMenuTrigger>
      <ContextMenuContent className="w-64">
        <ContextMenuGroup>
          <ContextMenuLabel className="truncate">{item.name}</ContextMenuLabel>
        </ContextMenuGroup>
        <ContextMenuSeparator />
        <EquipmentReforgeMenu slotId={slotId} worn={worn} />
        {isUpgradable(item) ? (
          <EquipmentUpgradeMenu slotId={slotId} worn={worn} />
        ) : null}
        <EquipmentSocketMenu slotId={slotId} worn={worn} />
        <EquipmentSlotLockItems slotId={slotId} />
        <ContextMenuItem onClick={() => pickItem(slotId)}>
          {t("equipment.change")}
        </ContextMenuItem>
        <ContextMenuItem
          render={<Link {...itemPageLink(item, worn.upgrade)} />}
        >
          {t("equipment.openItem")}
        </ContextMenuItem>
        <ContextMenuItem onClick={() => unequip(slotId)}>
          {t("equipment.takeOff")}
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}
