import type { ReactNode } from "react";
import type { CatalogItemDtoOutput } from "@lootlog/client/catalog";
import { CommandGroup } from "@lootlog/ui/components/command";
import { ItemPickerRow } from "./item-picker-row";

type ItemPickerGroupProps = {
  heading?: string;
  items: ReadonlyArray<CatalogItemDtoOutput>;
  query: string;
  wornId?: number;
  disabled: boolean;
  onPick: (item: CatalogItemDtoOutput) => void;
  children?: ReactNode;
};

export function ItemPickerGroup({
  heading,
  items,
  query,
  wornId,
  disabled,
  onPick,
  children,
}: ItemPickerGroupProps) {
  if (items.length === 0 && children === undefined) return null;

  return (
    <CommandGroup heading={heading}>
      {items.map((item) => (
        <ItemPickerRow
          key={item.id}
          item={item}
          value={`item-${item.id}`}
          query={query}
          isWorn={wornId === item.id}
          disabled={disabled}
          onSelect={() => onPick(item)}
        />
      ))}
      {children}
    </CommandGroup>
  );
}
