import type { EquipmentSet } from "@lootlog/domain/equipment-set";
import type { EquipmentSlotId } from "@lootlog/domain/equipment-slots";
import { EquipmentGrid } from "@/components/equipment/equipment-grid";
import { SavedSetSlot } from "@/components/equipment/saved-set-slot";
import { useSocketCatalog } from "@/hooks/use-socket-items";
import {
  hasSocketSymbol,
  type SetItems,
  wornItemsOf,
} from "@/hooks/use-worn-items";
import { t } from "@/i18n/messages";

type BuildDollProps = {
  set: EquipmentSet;
  itemsById: SetItems["itemsById"];
  label: string;
  changed: ReadonlySet<EquipmentSlotId>;
};

export function BuildDoll({ set, itemsById, label, changed }: BuildDollProps) {
  const { items: symbols } = useSocketCatalog(hasSocketSymbol(set));
  const wornItems = wornItemsOf({ set, itemsById, symbols });

  return (
    <figure className="flex flex-col items-center gap-2">
      <figcaption className="text-xs font-medium text-muted-foreground">
        {label}
      </figcaption>
      <EquipmentGrid
        size="md"
        renderSlot={(slot) => (
          <span className="relative">
            <SavedSetSlot slot={slot} worn={wornItems.get(slot.id)} />
            {changed.has(slot.id) ? (
              <span
                role="img"
                aria-label={t("buildFinder.changedSlot")}
                className="absolute -top-1 -right-1 size-2.5 rounded-full bg-primary ring-2 ring-card"
              />
            ) : null}
          </span>
        )}
      />
    </figure>
  );
}
