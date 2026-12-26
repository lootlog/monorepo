import { cn } from "cn";
import { LIST_TILE_INSET_CLASS } from "@lootlog/ui/lib/list-tile";

export const HERO_SIGHTING_ROW_CLASS = cn(
  "grid grid-cols-[2.25rem_minmax(0,1fr)_auto] gap-x-3 py-3",
  "xl:grid-cols-[2.25rem_minmax(0,1.3fr)_minmax(0,1.1fr)_minmax(0,0.85fr)_minmax(0,1fr)_4.25rem] xl:items-center",
  LIST_TILE_INSET_CLASS,
);
