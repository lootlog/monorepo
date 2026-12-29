import {
  LIST_TILE_GRID_CELL_CLASS,
  LIST_TILE_GRID_CLASS,
  LIST_TILE_RULE_CLASS,
} from "@lootlog/ui/lib/list-tile";
import type { ViewMode } from "@lootlog/ui/components/view-mode-toggle";
import { cn } from "cn";

export const RESERVATIONS_VIEW_MODE_KEY = "reservations-view-mode";

export const RESERVATIONS_GRID_MEDIA_QUERY = "(min-width: 64rem)";

export const getReservationCollectionClassName = (viewMode: ViewMode) =>
  viewMode === "grid"
    ? cn(LIST_TILE_GRID_CLASS, "lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4")
    : "grid grid-cols-1 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1fr)_auto_auto] lg:gap-x-4";

export const getReservationCellClassName = (viewMode: ViewMode) =>
  viewMode === "grid"
    ? LIST_TILE_GRID_CELL_CLASS
    : cn(LIST_TILE_RULE_CLASS, "col-span-full grid grid-cols-subgrid");
