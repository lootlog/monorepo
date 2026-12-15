import { keepPreviousData } from "@tanstack/react-query";
import { cn } from "cn";
import { useState } from "react";
import {
  type CatalogItemDtoOutput,
  useCatalogControllerGetItems,
} from "@lootlog/client/catalog";
import { CommandDialog, CommandList } from "@lootlog/ui/components/command";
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
import {
  type ItemsSearch,
  splitList,
  toCatalogParams,
} from "@/lib/items-search";
import type { SetPickerFilters } from "@/lib/set-picker-filters";
import { SetItemPickerFilters } from "./set-item-picker-filters";
import { SetItemPickerToolbar } from "./set-item-picker-toolbar";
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

const slotSearch = ({
  slotId,
  fittingTypes,
  query,
  profession,
  level,
  filters,
}: {
  slotId: EquipmentSlotId;
  fittingTypes: readonly string[] | undefined;
  query: string;
  profession: EquipmentSet["profession"];
  level: number | null;
  filters: SetPickerFilters;
}): ItemsSearch => ({
  ...EMPTY_ITEMS_SEARCH,
  query,
  scope: "equipment",
  slot: fittingTypes ? "" : slotId,
  types: fittingTypes?.join(",") ?? "",
  professions: profession ?? "",
  ...filters,
  maxLevel: filters.maxLevel ?? level ?? undefined,
});

type SetItemPickerProps = {
  slotId: EquipmentSlotId;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  filters: SetPickerFilters;
  onFiltersChange: (filters: SetPickerFilters) => void;
};

export function SetItemPicker({
  slotId,
  open,
  onOpenChange,
  filters,
  onFiltersChange,
}: SetItemPickerProps) {
  const { set, equip } = useEquipmentSet();
  const wornItems = useWornItems();
  const [query, setQuery] = useState("");
  const [hasFiltersOpen, setHasFiltersOpen] = useState(false);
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

  const characterLevel = scalesToLevel ? null : set.level;

  const search = slotSearch({
    slotId,
    fittingTypes,
    query: debouncedQuery,
    profession: set.profession,
    level: characterLevel,
    filters,
  });

  const { data, isPending, isError, isFetching, isPlaceholderData } =
    useCatalogControllerGetItems(
      { ...toCatalogParams(search), limit: HITS },
      { query: { enabled: open, placeholderData: keepPreviousData } },
    );

  const hits = data?.hits ?? [];
  const isStale = debouncedQuery !== query.trim() || isPlaceholderData;

  const pickableTypes = fittingTypes ?? slotTypes(slotId);
  const showsType = pickableTypes.length > 1;

  const testHits = useFittingTestItems({
    types: pickableTypes,
    rarities: splitList(filters.rarities),
    query: debouncedQuery,
    character: {
      profession: set.profession,
      level: characterLevel,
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

  return (
    <CommandDialog
      shouldFilter={false}
      open={open}
      onOpenChange={onOpenChange}
      value={highlightedValue}
      onValueChange={setSelectedValue}
      title={t("setPicker.title", { slot: slotLabel })}
      description={t("setPicker.description")}
      className={cn(ITEM_PICKER_DIALOG_CLASS, "md:max-w-[860px]")}
    >
      <ItemPickerInput
        value={query}
        onValueChange={setQuery}
        placeholder={t("setPicker.placeholder", { slot: slotLabel })}
        isRefreshing={isFetching && !isPending}
      />
      <SetItemPickerToolbar
        filters={filters}
        onFiltersChange={onFiltersChange}
        hasFiltersOpen={hasFiltersOpen}
        onFiltersOpenChange={setHasFiltersOpen}
        character={describeCharacter(set, scalesToLevel)}
      />
      <div className="flex min-h-0">
        <SetItemPickerFilters
          search={search}
          filters={filters}
          onFiltersChange={onFiltersChange}
          onClose={() => setHasFiltersOpen(false)}
          className={hasFiltersOpen ? undefined : "max-md:hidden"}
        />
        <CommandList
          className={cn(
            ITEM_PICKER_LIST_CLASS,
            "min-w-0 flex-1",
            hasFiltersOpen && "max-md:hidden",
          )}
        >
          <ItemPickerGroup
            heading={t("setPicker.testItems")}
            items={testHits}
            query={debouncedQuery}
            wornId={wornId}
            showsType={showsType}
            disabled={isStale}
            onPick={pick}
          />
          <ItemPickerState isError={isError} isPending={isPending}>
            <ItemPickerGroup
              heading={catalogHeading}
              items={hits}
              query={debouncedQuery}
              wornId={wornId}
              showsType={showsType}
              disabled={isStale}
              onPick={pick}
            />
            {hits.length === 0 ? <ItemPickerNoResults /> : null}
          </ItemPickerState>
        </CommandList>
      </div>
    </CommandDialog>
  );
}
