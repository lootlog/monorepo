import { cn } from "cn";
import { LIST_TILE_INSET_CLASS } from "@lootlog/ui/lib/list-tile";

export const HERO_SIGHTING_ROW_CLASS = cn(
  "grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-2 gap-y-1.5 py-2",
  "xl:grid-cols-[2.25rem_minmax(0,1fr)_minmax(0,1fr)_minmax(13rem,1fr)_minmax(11.5rem,0.8fr)] xl:items-center xl:gap-x-3",
  LIST_TILE_INSET_CLASS,
);
