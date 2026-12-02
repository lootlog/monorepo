import { resolveItemRarity } from "@lootlog/domain/item-rarity";
import { itemIconUrl } from "@lootlog/domain/margonem-cdn";
import { ITEM_RARITY_FRAME_CLASS } from "@lootlog/ui/lib/item-rarity-colors";
import { cn } from "cn";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import type { WornItem } from "@/hooks/use-worn-items";
import type { EquipmentSlotId } from "@lootlog/domain/equipment-slots";

type EquipmentSetDockPreviewProps = {
  wornItems: ReadonlyMap<EquipmentSlotId, WornItem>;
};

export function EquipmentSetDockPreview({
  wornItems,
}: EquipmentSetDockPreviewProps) {
  const { lastEquip } = useEquipmentSet();

  return (
    <span aria-hidden="true" className="flex min-w-0 -space-x-2">
      {[...wornItems].map(([slotId, { item }]) => (
        <span
          key={slotId}
          className={cn(
            "relative flex size-7 shrink-0 items-center justify-center rounded-md border ring-2 ring-sidebar",
            ITEM_RARITY_FRAME_CLASS[resolveItemRarity(item.rarity)],
            "bg-sidebar",
          )}
        >
          <img
            src={itemIconUrl(item.icon)}
            alt=""
            width={32}
            height={32}
            className="size-6 [image-rendering:pixelated]"
          />
          {lastEquip?.slotId === slotId ? (
            <span
              key={lastEquip.serial}
              className="pointer-events-none absolute inset-0 animate-arrival rounded-md motion-reduce:animate-none"
            />
          ) : null}
        </span>
      ))}
    </span>
  );
}
