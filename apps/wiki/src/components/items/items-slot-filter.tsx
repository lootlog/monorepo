import { FILTER_PILL_CLASS } from "@lootlog/ui/lib/filter-pill";
import { toggleVariants } from "@lootlog/ui/lib/toggle-variants";
import { findEquipmentSlotById } from "@lootlog/domain/equipment-slots";
import { cn } from "cn";
import { FilterSection } from "@/components/common/filter-section";
import { Hint } from "@/components/common/hint";
import { EquipmentGrid } from "@/components/equipment/equipment-grid";
import { EquipmentSlotIcon } from "@/components/equipment/equipment-slot-icon";
import { t } from "@/i18n/messages";
import { effectiveScope, type ItemsSearch } from "@/lib/items-search";

type ItemsSlotFilterProps = {
  search: ItemsSearch;
  onChange: (change: Partial<ItemsSearch>) => void;
};

export function ItemsSlotFilter({ search, onChange }: ItemsSlotFilterProps) {
  const selectedSlot = findEquipmentSlotById(search.slot);
  const scope = effectiveScope(search);
  const isOtherScope = scope === "other" || scope === "crafting";

  const selectSlot = (slotId: string, isSelected: boolean) => {
    if (isSelected) {
      onChange({ slot: "" });

      return;
    }

    const next: Partial<ItemsSearch> = { slot: slotId, types: "" };

    if (isOtherScope) {
      next.scope = search.query.trim() ? "equipment" : "";
    }

    onChange(next);
  };

  return (
    <FilterSection
      title={t("filters.slot")}
      count={selectedSlot ? 1 : 0}
      onClear={() => onChange({ slot: "" })}
      defaultOpen
    >
      <EquipmentGrid
        size="sm"
        className="mx-auto"
        renderSlot={(slot) => {
          const isSelected = search.slot === slot.id;

          return (
            <Hint label={t(`slots.${slot.id}`)}>
              <button
                type="button"
                aria-pressed={isSelected}
                aria-label={t(`slots.${slot.id}`)}
                onClick={() => selectSlot(slot.id, isSelected)}
                className={cn(
                  toggleVariants({ variant: "outline" }),
                  FILTER_PILL_CLASS,
                  "size-full p-0 aria-pressed:text-primary",
                )}
              >
                <EquipmentSlotIcon slot={slot.id} className="size-5" />
              </button>
            </Hint>
          );
        }}
      />
    </FilterSection>
  );
}
