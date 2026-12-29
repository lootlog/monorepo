import { isAppearanceNpcType } from "@lootlog/schema/npc-appearance";
import {
  NPC_TYPE_PILL_CLASS,
  npcTypeColorStyle,
} from "@lootlog/ui/lib/npc-type-colors";
import { Skull } from "lucide-react";
import { formatLevel } from "@lootlog/domain/profession";
import { NpcSearchTile } from "@/components/tiles/npc-search-tile";
import {
  SearchCombobox,
  type SearchComboboxOption,
} from "@/components/filters/search-combobox";
import { FilterPills } from "@lootlog/ui/components/filter-pills";
import { LootLevelRangeFilter } from "./loot-level-range-filter";
import type { useLootFilterFields } from "./use-loot-filter-fields";

type Props = Pick<
  ReturnType<typeof useLootFilterFields>,
  | "t"
  | "npcTypeOptions"
  | "filters"
  | "updateFilters"
  | "npcHits"
  | "npcsSearchValue"
  | "setNpcsSearchValue"
  | "isNpcsSearching"
  | "npcsSearchError"
  | "levelRanges"
>;

export const LootNpcFilters = ({
  t,
  npcTypeOptions,
  filters,
  updateFilters,
  npcHits,
  npcsSearchValue,
  setNpcsSearchValue,
  isNpcsSearching,
  npcsSearchError,
  levelRanges,
}: Props) => {
  const npcOptions: SearchComboboxOption[] = npcHits.map((npc) => ({
    value: npc.name,
    label: npc.name,
    description: t(`npcType.${npc.type}`),
    meta:
      npc.lvl > 0
        ? t("loots.searchCommand.level", {
            level: formatLevel(npc.lvl, npc.prof),
          })
        : undefined,
    icon: <NpcSearchTile icon={npc.icon} name={npc.name} />,
  }));

  return (
    <>
      <SearchCombobox
        promptIcon={Skull}
        options={npcOptions}
        selected={filters.npcs}
        onSelectedChange={(values) => updateFilters({ npcs: values })}
        searchValue={npcsSearchValue}
        onSearchChange={setNpcsSearchValue}
        placeholder={t("loots.filtersPanel.npcSection.npcsPlaceholder")}
        searchPlaceholder={t(
          "loots.filtersPanel.npcSection.npcsSearchPlaceholder",
        )}
        loading={isNpcsSearching}
        errorMessage={
          npcsSearchError ? t("common.searchUnavailable") : undefined
        }
      />

      <FilterPills
        layout="four-columns"
        label={t("loots.filtersPanel.npcSection.npcTypesLabel")}
        options={npcTypeOptions.map((option) =>
          isAppearanceNpcType(option.value)
            ? {
                ...option,
                style: npcTypeColorStyle(option.value),
                className: `${NPC_TYPE_PILL_CLASS} aria-pressed:text-foreground`,
              }
            : option,
        )}
        value={filters.npcTypes}
        onValueChange={(npcTypes) => updateFilters({ npcTypes })}
      />

      <LootLevelRangeFilter
        debounceMs={levelRanges.debounceMs}
        min={levelRanges.npc.min}
        max={levelRanges.npc.max}
        onChange={({ min, max }) =>
          updateFilters({
            ...(min !== undefined && { npcLevelMin: min }),
            ...(max !== undefined && { npcLevelMax: max }),
          })
        }
      />
    </>
  );
};
