import { LIST_TILE_INSET_CLASS } from "@lootlog/ui/lib/list-tile";

export const FEED_ROW_CLASS = `relative grid grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-x-2 gap-y-2 py-3 @sm:gap-x-3 @xl:grid-cols-[2.5rem_minmax(0,1fr)_auto_auto] @2xl:grid-cols-[2.5rem_minmax(0,1fr)_auto_6.5rem_auto] ${LIST_TILE_INSET_CLASS}`;

export const FEED_LOOT_CLASS =
  "col-span-2 col-start-2 row-start-2 flex min-w-0 @xl:col-span-1 @xl:col-start-3 @xl:row-start-1 @xl:justify-end";

export const FEED_ORGANIZATIONS_CLASS =
  "col-start-3 row-start-1 @xl:col-start-4 @2xl:col-start-5";
