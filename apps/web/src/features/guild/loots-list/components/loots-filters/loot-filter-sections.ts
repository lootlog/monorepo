import { Package, Skull, Users, type LucideIcon } from "lucide-react";
import type { useLootFiltersSidebar } from "./use-loot-filters-sidebar";
import { cn } from "cn";
import type { useLootFilterFields } from "./use-loot-filter-fields";
import { DENSE_TEXT_CLASS } from "@lootlog/ui/lib/typography";

export const lootFilterPanelWidth = (docked: boolean) =>
  docked ? "w-[340px]" : "w-21";

export const LOOT_FILTER_CATEGORY_CLASS = cn(
  DENSE_TEXT_CLASS,
  "font-semibold text-foreground",
);

export type LootFiltersState = ReturnType<typeof useLootFiltersSidebar>;

export type LootFilterSectionKey = "npc" | "item" | "player";

export const LOOT_FILTER_SECTIONS: ReadonlyArray<{
  key: LootFilterSectionKey;
  icon: LucideIcon;
  titleKey: string;
}> = [
  { key: "npc", icon: Skull, titleKey: "loots.filtersPanel.npcSection.title" },
  {
    key: "item",
    icon: Package,
    titleKey: "loots.filtersPanel.itemSection.title",
  },
  {
    key: "player",
    icon: Users,
    titleKey: "loots.filtersPanel.playerSection.title",
  },
];

export const getLootFilterSectionState = (
  state: ReturnType<typeof useLootFilterFields>,
  key: LootFilterSectionKey,
) => {
  switch (key) {
    case "npc":
      return {
        count: state.npcActiveFilterCount,
        clear: state.clearNpcFilters,
      };
    case "item":
      return {
        count: state.itemActiveFilterCount,
        clear: state.clearItemFilters,
      };
    case "player":
      return {
        count: state.playerActiveFilterCount,
        clear: state.clearPlayerFilters,
      };
  }
};
