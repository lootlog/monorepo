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
          "relative grid h-full grid-cols-[minmax(0,1fr)_auto] items-center gap-y-1",
          !grid && "lg:grid-cols-[minmax(0,1fr)_auto_auto]",
        )}
      >
        <div className="flex min-w-0 flex-col gap-0.5 self-start">
          {title}
          {status}
        </div>
        <div
          className={cn(
            "flex flex-wrap items-center gap-1 empty:hidden",
            "col-span-2 row-start-2",
            !grid && "lg:col-span-1 lg:col-start-2 lg:row-start-1",
          )}
        >
          {images}
        </div>
        <div
          className={cn(
            "col-start-2 row-start-1",
            grid ? "self-start" : "lg:col-start-3",
          )}
        >
          {actions}
        </div>
      </div>
    </div>
  );
}
