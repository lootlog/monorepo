import type { CatalogItemDtoOutput } from "@lootlog/client/catalog";
import { CommandGroup } from "@lootlog/ui/components/command";
import { ItemPickerRow } from "./item-picker-row";

type ItemPickerGroupProps = {
  heading?: string;
  items: ReadonlyArray<CatalogItemDtoOutput>;
  query: string;
  wornId?: number;
  showsType: boolean;
  disabled: boolean;
  onPick: (item: CatalogItemDtoOutput) => void;
};

export function ItemPickerGroup({
  heading,
  items,
  query,
  wornId,
  showsType,
  disabled,
  onPick,
}: ItemPickerGroupProps) {
  if (items.length === 0) return null;

  return (
    <CommandGroup heading={heading}>
      {items.map((item) => (
        <ItemPickerRow
          key={item.id}
          item={item}
          value={`item-${item.id}`}
          query={query}
          isWorn={wornId === item.id}
          showsType={showsType}
          disabled={disabled}
          onSelect={() => onPick(item)}
        />
      ))}
    </CommandGroup>
  );
}
