import type { ViewMode } from "@lootlog/ui/components/view-mode-toggle";
import { LIST_TILE_INSET_CLASS } from "@lootlog/ui/lib/list-tile";
import { createStoredPreference } from "./stored-preference";

const ITEM_COLUMNS_CLASS =
  "grid grid-cols-[repeat(auto-fill,minmax(min(28rem,100%),1fr))] border-t border-border/40";

const ITEM_SINGLE_COLUMN_CLASS = "grid grid-cols-1 border-t border-border/40";

export const ITEM_LIST_CLASS = ITEM_COLUMNS_CLASS;

export const ITEM_ROW_CLASS = `flex h-full min-w-0 items-center gap-2.5 border-b border-border/40 py-2 ${LIST_TILE_INSET_CLASS}`;

export const ITEM_ROW_SKELETON_CLASS = "mx-3 my-1.5 rounded-md sm:mx-4";

export const ITEM_ROW_HOVER_CLASS =
  "transition-colors duration-150 hover:bg-accent/30 motion-reduce:transition-none";

const VIEW_MODES: readonly ViewMode[] = ["grid", "list"];

export const [useItemListViewMode, setItemListViewMode] =
  createStoredPreference("lootlog.wiki.itemListView", VIEW_MODES, "grid");

export const useItemListClass = () =>
  useItemListViewMode() === "list"
    ? ITEM_SINGLE_COLUMN_CLASS
    : ITEM_COLUMNS_CLASS;
