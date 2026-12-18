import { LIST_TILE_INSET_CLASS } from "@lootlog/ui/lib/list-tile";

export const FEED_ROW_CLASS = `grid grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 py-3 @lg:grid-cols-[2.5rem_minmax(0,1fr)_auto_auto] ${LIST_TILE_INSET_CLASS}`;

export const FEED_LOOT_CLASS =
  "col-span-2 col-start-2 row-start-2 flex min-w-0 @lg:col-span-1 @lg:col-start-3 @lg:row-start-1 @lg:justify-end";

export const FEED_ORGANIZATIONS_CLASS =
  "col-start-3 row-start-1 @lg:col-start-4";
