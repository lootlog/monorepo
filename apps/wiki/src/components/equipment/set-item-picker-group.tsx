import type { ReactNode } from "react";
import type { CatalogItemDtoOutput } from "@lootlog/client/catalog";
import { CommandGroup } from "@lootlog/ui/components/command";
import { SetItemPickerRow } from "./set-item-picker-row";

type SetItemPickerGroupProps = {
  heading?: string;
  items: ReadonlyArray<CatalogItemDtoOutput>;
  query: string;
  wornId: number | undefined;
  disabled: boolean;
  onPick: (item: CatalogItemDtoOutput) => void;
  children?: ReactNode;
};

export function SetItemPickerGroup({
  heading,
  items,
  query,
  wornId,
  disabled,
  onPick,
  children,
}: SetItemPickerGroupProps) {
  if (items.length === 0 && children === undefined) return null;

  return (
    <CommandGroup heading={heading}>
      {items.map((item) => (
        <SetItemPickerRow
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
