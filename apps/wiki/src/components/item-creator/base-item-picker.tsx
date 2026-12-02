import { keepPreviousData } from "@tanstack/react-query";
import { useState } from "react";
import {
  type CatalogItemDtoOutput,
  useCatalogControllerGetItems,
} from "@lootlog/client/catalog";
import { CREATED_ITEM_TYPES } from "@lootlog/domain/item-creation";
import { CommandDialog, CommandList } from "@lootlog/ui/components/command";
import { useDebounce } from "@lootlog/ui/hooks/use-debounce";
import {
  ITEM_PICKER_DIALOG_CLASS,
  ITEM_PICKER_LIST_CLASS,
} from "@/components/common/item-picker-dialog";
import { ItemPickerGroup } from "@/components/common/item-picker-group";
import { ItemPickerInput } from "@/components/common/item-picker-input";
import { ItemPickerNoResults } from "@/components/common/item-picker-no-results";
import { ItemPickerState } from "@/components/common/item-picker-state";
import { t } from "@/i18n/messages";
import { toCatalogParams } from "@/lib/items-search";
import { EMPTY_ITEMS_SEARCH } from "@/navigation/wiki-navigation";

const HITS = 40;

type BaseItemPickerProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPick: (item: CatalogItemDtoOutput) => void;
};

export function BaseItemPicker({
  open,
  onOpenChange,
  onPick,
}: BaseItemPickerProps) {
  const [query, setQuery] = useState("");
  const [selectedValue, setSelectedValue] = useState("");
  const debouncedQuery = useDebounce(query.trim(), 150);

  const { data, isPending, isError, isFetching, isPlaceholderData } =
    useCatalogControllerGetItems(
      {
        ...toCatalogParams({
          ...EMPTY_ITEMS_SEARCH,
          query: debouncedQuery,
          scope: "equipment",
          types: CREATED_ITEM_TYPES.join(","),
        }),
        limit: HITS,
      },
      { query: { enabled: open, placeholderData: keepPreviousData } },
    );

  const hits = data?.hits ?? [];
  const isStale = debouncedQuery !== query.trim() || isPlaceholderData;
  const rowValues = hits.map((item) => `item-${item.id}`);

  const highlightedValue = rowValues.includes(selectedValue)
    ? selectedValue
    : (rowValues[0] ?? "");

  return (
    <CommandDialog
      shouldFilter={false}
      open={open}
      onOpenChange={onOpenChange}
      value={highlightedValue}
      onValueChange={setSelectedValue}
      title={t("itemCreator.basePickerTitle")}
      description={t("itemCreator.basePickerDescription")}
      className={ITEM_PICKER_DIALOG_CLASS}
    >
      <ItemPickerInput
        value={query}
        onValueChange={setQuery}
        placeholder={t("itemCreator.basePickerPlaceholder")}
        isRefreshing={isFetching && !isPending}
      />
      <CommandList className={ITEM_PICKER_LIST_CLASS}>
        <ItemPickerState isError={isError} isPending={isPending}>
          <ItemPickerGroup
            items={hits}
            query={debouncedQuery}
            disabled={isStale}
            onPick={onPick}
          >
            {hits.length === 0 ? (
              <ItemPickerNoResults
                message={t("itemCreator.basePickerNoResults")}
              />
            ) : null}
          </ItemPickerGroup>
        </ItemPickerState>
      </CommandList>
    </CommandDialog>
  );
}
