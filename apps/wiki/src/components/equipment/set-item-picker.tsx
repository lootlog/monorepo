import { keepPreviousData } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Search } from "lucide-react";
import { useState } from "react";
import {
  type CatalogItemDtoOutput,
  useCatalogControllerGetItems,
} from "@lootlog/client/catalog";
import { Button } from "@lootlog/ui/components/button";
import { CommandDialog, CommandList } from "@lootlog/ui/components/command";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@lootlog/ui/components/toggle-group";
import { useDebounce } from "@lootlog/ui/hooks/use-debounce";
import { ItemPickerInput } from "@/components/common/item-picker-input";
import { ItemPickerNoResults } from "@/components/common/item-picker-no-results";
import { ItemPickerState } from "@/components/common/item-picker-state";
import {
  ITEM_PICKER_DIALOG_CLASS,
  ITEM_PICKER_LIST_CLASS,
} from "@/components/common/item-picker-dialog";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { useFittingTestItems } from "@/hooks/use-test-items";
import { useWornItems } from "@/hooks/use-worn-items";
import { t } from "@/i18n/messages";
import type { EquipmentSet } from "@lootlog/domain/equipment-set";
import {
  type EquipmentSlotId,
  fittingSecondaryTypes,
  slotTypes,
} from "@lootlog/domain/equipment-slots";
import { RARITY_OPTIONS } from "@/lib/item-options";
import { type ItemsSearch, toCatalogParams } from "@/lib/items-search";
import { EMPTY_ITEMS_SEARCH } from "@/navigation/wiki-navigation";
import { ItemPickerGroup } from "@/components/common/item-picker-group";

const HITS = 40;

const describeCharacter = (
  { profession, level }: Pick<EquipmentSet, "profession" | "level">,
  scalesToLevel: boolean,
) => {
  const parts = [
    profession ? t(`filters.professions.${profession}`) : undefined,
    level === null
      ? undefined
      : t(scalesToLevel ? "setPicker.atLevel" : "setPicker.upToLevel", {
          level,
        }),
  ].filter((part) => part !== undefined);

  return parts.length > 0 ? parts.join(" · ") : t("setPicker.anyCharacter");
};

type SetItemPickerProps = {
  slotId: EquipmentSlotId;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function SetItemPicker({
  slotId,
  open,
  onOpenChange,
}: SetItemPickerProps) {
  const { set, equip } = useEquipmentSet();
  const wornItems = useWornItems();
  const [query, setQuery] = useState("");
  const [rarities, setRarities] = useState<string[]>([]);
  const debouncedQuery = useDebounce(query.trim(), 150);

  const slotLabel = t(`slots.${slotId}`);
  const scalesToLevel = slotId === "blessing";
  const worn = wornItems.get(slotId);

  const fittingTypes =
    slotId === "secondary"
      ? fittingSecondaryTypes(
          wornItems.get("weapon")?.item.type,
          set.profession,
        )
      : undefined;

  const search: ItemsSearch = {
    ...EMPTY_ITEMS_SEARCH,
    query: debouncedQuery,
    scope: "equipment",
    slot: fittingTypes ? "" : slotId,
    types: fittingTypes?.join(",") ?? "",
    professions: set.profession ?? "",
    maxLevel: scalesToLevel ? undefined : (set.level ?? undefined),
    rarities: rarities.join(","),
  };

  const { data, isPending, isError, isFetching, isPlaceholderData } =
    useCatalogControllerGetItems(
      { ...toCatalogParams(search), limit: HITS },
      { query: { enabled: open, placeholderData: keepPreviousData } },
    );

  const hits = data?.hits ?? [];
  const isStale = debouncedQuery !== query.trim() || isPlaceholderData;

  const testHits = useFittingTestItems({
    types: fittingTypes ?? slotTypes(slotId),
    rarities,
    query: debouncedQuery,
    character: {
      profession: set.profession,
      level: scalesToLevel ? null : set.level,
    },
  });

  const pick = (item: CatalogItemDtoOutput) => {
    equip(item);
    onOpenChange(false);
  };

  const wornId = worn?.item.id;

  const catalogHeading =
    testHits.length > 0 ? t("setPicker.catalogItems") : undefined;

  const rowValues = [
    ...testHits.map((item) => `item-${item.id}`),
    ...hits.map((item) => `item-${item.id}`),
  ];

  const [selectedValue, setSelectedValue] = useState("");

  const highlightedValue = rowValues.includes(selectedValue)
    ? selectedValue
    : (rowValues[0] ?? "");

  const character = describeCharacter(set, scalesToLevel);

  return (
    <CommandDialog
      shouldFilter={false}
      open={open}
      onOpenChange={onOpenChange}
      value={highlightedValue}
      onValueChange={setSelectedValue}
      title={t("setPicker.title", { slot: slotLabel })}
      description={t("setPicker.description")}
      className={ITEM_PICKER_DIALOG_CLASS}
    >
      <ItemPickerInput
        value={query}
        onValueChange={setQuery}
        placeholder={t("setPicker.placeholder", { slot: slotLabel })}
        isRefreshing={isFetching && !isPending}
      />
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border px-3.5 py-2">
        <ToggleGroup
          aria-label={t("filters.rarity")}
          multiple
          variant="outline"
          size="sm"
          spacing={1.5}
          className="flex-wrap"
          value={rarities}
          onValueChange={setRarities}
        >
          {RARITY_OPTIONS.map((rarity) => (
            <ToggleGroupItem key={rarity} value={rarity}>
              {t(`itemRarity.${rarity}`)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <p className="ml-auto text-xs text-muted-foreground">{character}</p>
      </div>
      <CommandList className={ITEM_PICKER_LIST_CLASS}>
        <ItemPickerGroup
          heading={t("setPicker.testItems")}
          items={testHits}
          query={debouncedQuery}
          wornId={wornId}
          disabled={isStale}
          onPick={pick}
        />
        <ItemPickerState isError={isError} isPending={isPending}>
          <ItemPickerGroup
            heading={catalogHeading}
            items={hits}
            query={debouncedQuery}
            wornId={wornId}
            disabled={isStale}
            onPick={pick}
          >
            {hits.length === 0 ? <ItemPickerNoResults /> : null}
          </ItemPickerGroup>
        </ItemPickerState>
      </CommandList>
      <div className="border-t border-border p-1.5">
        <Button
          variant="ghost"
          size="sm"
          nativeButton={false}
          className="w-full justify-start text-muted-foreground"
          render={
            <Link
              to="/items"
              search={search}
              onClick={() => onOpenChange(false)}
              onKeyDown={(event) => {
                if (event.key === "Enter") event.stopPropagation();
              }}
            />
          }
        >
          <Search aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate text-left">
            {t("setPicker.allFilters")}
          </span>
          <ArrowRight aria-hidden="true" />
        </Button>
      </div>
    </CommandDialog>
  );
}
