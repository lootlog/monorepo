import type { ViewMode } from "@lootlog/ui/components/view-mode-toggle";
import {
  LIST_TILE_GRID_CELL_CLASS,
  LIST_TILE_GRID_CLASS,
  LIST_TILE_RULE_CLASS,
  LIST_TILE_INSET_CLASS,
} from "@lootlog/ui/lib/list-tile";
import { cn } from "cn";

export const TIMERS_VIEW_MODE_KEY = "timers-view-mode";

export const TIMERS_GRID_MEDIA_QUERY = "(min-width: 64rem)";

export const getTimerGroupClassName = (viewMode: ViewMode) =>
  viewMode === "grid"
    ? cn(LIST_TILE_GRID_CLASS, "lg:grid-cols-2 2xl:grid-cols-3")
    : "flex flex-col";

export const getTimerCellClassName = (viewMode: ViewMode) =>
  cn(
    "@container",
    viewMode === "grid" ? LIST_TILE_GRID_CELL_CLASS : LIST_TILE_RULE_CLASS,
  );

export const TIMER_ROW_CLASS = cn(
  "flex min-h-13 w-full items-center gap-2 py-1.5 @md:gap-3",
  LIST_TILE_INSET_CLASS,
);
