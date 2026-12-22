import { cn } from "cn";
import { LIST_TILE_INSET_CLASS } from "@lootlog/ui/lib/list-tile";

export const HERO_RUN_ROW_CLASS = cn(
  "grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-3 gap-y-2.5 py-3",
  "xl:grid-cols-[2.25rem_minmax(0,1fr)_minmax(0,1fr)_12rem_minmax(0,0.75fr)] xl:items-center xl:gap-x-4",
  LIST_TILE_INSET_CLASS,
);
