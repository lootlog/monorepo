import { EQUIPMENT_SLOTS } from "@lootlog/domain/equipment-slots";
import { FilterSection } from "@/components/common/filter-section";
import { FilterTile } from "@/components/filter-tile";
import { t } from "@/i18n/messages";
import { ITEM_TYPE_OPTIONS } from "@/lib/item-options";
import {
  effectiveScope,
  type ItemsSearch,
  joinList,
  splitList,
} from "@/lib/items-search";

type ItemsOtherTypesFilterProps = {
  search: ItemsSearch;
  onChange: (change: Partial<ItemsSearch>) => void;
};

const OTHER_TYPE_OPTIONS = ITEM_TYPE_OPTIONS.filter(
  (type) => !EQUIPMENT_SLOTS.some((slot) => slot.types.includes(type)),
);

export function ItemsOtherTypesFilter({
  search,
  onChange,
}: ItemsOtherTypesFilterProps) {
  const types = splitList(search.types);
  const scope = effectiveScope(search);
  const isOtherScope = scope === "other" || scope === "crafting";
  const isCrafting = scope === "crafting";

  const toggleOtherType = (value: string) => (pressed: boolean) => {
    const nextTypes = joinList(
      pressed
        ? [...types, value]
        : types.filter((current) => current !== value),
    );

    if (!pressed) {
      onChange({ types: nextTypes });

      return;
    }

    const next: Partial<ItemsSearch> = { types: nextTypes, slot: "" };

    if (scope === "equipment" || scope === "crafting") {
      next.scope = "other";
    }

    onChange(next);
  };

  const clearOtherTypes = () => {
    const next: Partial<ItemsSearch> = { types: "" };

    if (isCrafting) {
      next.scope = "other";
    }

    onChange(next);
  };

  return (
    <FilterSection
      key={isOtherScope ? "other-types-open" : "other-types"}
      title={t("filters.otherTypes")}
      count={types.length + (isCrafting ? 1 : 0)}
      onClear={clearOtherTypes}
      defaultOpen={isOtherScope}
    >
      <div className="flex flex-wrap gap-1.5">
        <FilterTile
          label={t("filters.crafting")}
          pressed={isCrafting}
          onPressedChange={(pressed) =>
            onChange(
              pressed
                ? { scope: "crafting", slot: "", types: "" }
                : { scope: "other" },
            )
          }
        />
        {OTHER_TYPE_OPTIONS.map((value) => (
          <FilterTile
            key={value}
            label={t(`itemType.${value}`)}
            pressed={types.includes(value)}
            onPressedChange={toggleOtherType(value)}
          />
        ))}
      </div>
    </FilterSection>
  );
}
