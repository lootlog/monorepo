import type { ReactNode } from "react";
import type { ViewMode } from "@lootlog/ui/components/view-mode-toggle";
import {
  LIST_TILE_HOVER_CLASS,
  WORKSPACE_LIST_ROW_CLASS,
} from "@lootlog/ui/lib/list-tile";
import { cn } from "cn";
import { getReservationCellClassName } from "./reservation-collection-layout";

type ReservationCardLayoutProps = {
  viewMode: ViewMode;
  title: ReactNode;
  status: ReactNode;
  actions: ReactNode;
  images: ReactNode;
};

export function ReservationCardLayout({
  viewMode,
  title,
  status,
  actions,
  images,
}: ReservationCardLayoutProps) {
  const grid = viewMode === "grid";

  return (
    <div data-list-tile className={getReservationCellClassName(viewMode)}>
      <div
        className={cn(
          WORKSPACE_LIST_ROW_CLASS,
          LIST_TILE_HOVER_CLASS,
          "relative grid h-full content-start grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-0.5 py-2",
          !grid &&
            "lg:col-span-full lg:content-center lg:py-3 lg:grid-cols-subgrid lg:gap-x-4",
        )}
      >
        <div className="min-w-0">{title}</div>
        <div className={cn("col-span-2 min-w-0", !grid && "lg:contents")}>
          {status}
        </div>
        <div
          className={cn(
            "flex flex-wrap items-center gap-1 empty:hidden",
            "col-span-2 row-start-3 mt-1",
            !grid &&
              "lg:col-span-1 lg:col-start-4 lg:row-start-1 lg:mt-0 lg:w-17 lg:justify-end xl:w-35",
          )}
        >
          {images}
        </div>
        <div
          className={cn("col-start-2 row-start-1", !grid && "lg:col-start-5")}
        >
          {actions}
        </div>
      </div>
    </div>
  );
}
