import type { ViewMode } from "@lootlog/ui/components/view-mode-toggle";
import {
  LIST_TILE_INSET_CLASS,
  LIST_TILE_RULE_CLASS,
} from "@lootlog/ui/lib/list-tile";
import { createStoredPreference } from "./stored-preference";

export const ITEM_GRID_CLASS =
  "grid border-t border-sidebar-border [clip-path:inset(0_1px_0_0)]";

const ITEM_COLUMNS_CLASS = `${ITEM_GRID_CLASS} grid-cols-[repeat(auto-fill,minmax(min(28rem,100%),1fr))]`;

const ITEM_SINGLE_COLUMN_CLASS = `${ITEM_GRID_CLASS} grid-cols-1`;

export const ITEM_LIST_CLASS = ITEM_COLUMNS_CLASS;

export const ITEM_ROW_CLASS = `flex h-full min-h-15 min-w-0 items-center gap-3 border-r py-2.5 ${LIST_TILE_RULE_CLASS} ${LIST_TILE_INSET_CLASS}`;

export const ITEM_ROW_SKELETON_CLASS = "h-9 flex-1 rounded-md";

const VIEW_MODES: readonly ViewMode[] = ["grid", "list"];

export const [useItemListViewMode, setItemListViewMode] =
  createStoredPreference("lootlog.wiki.itemListView", VIEW_MODES, "grid");

export const useItemListClass = () =>
  useItemListViewMode() === "list"
    ? ITEM_SINGLE_COLUMN_CLASS
    : ITEM_COLUMNS_CLASS;
