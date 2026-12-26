import { cn } from "cn";
import { LIST_TILE_GRID_CLASS } from "@lootlog/ui/lib/list-tile";

export const SETTINGS_GRID = cn(
  LIST_TILE_GRID_CLASS,
  "grid-cols-[repeat(auto-fill,minmax(min(100%,26rem),1fr))] [&>*]:min-w-0 [&>*]:border-r",
);
