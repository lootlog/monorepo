import type { ReactNode } from "react";
import type { ViewMode } from "@lootlog/ui/components/view-mode-toggle";
import {
  LIST_TILE_HOVER_CLASS,
  LIST_TILE_INSET_CLASS,
} from "@lootlog/ui/lib/list-tile";
import { cn } from "cn";
import { getReservationCellClassName } from "./reservation-collection-layout";

type ReservationCardLayoutProps = {
  viewMode: ViewMode;
  occupied?: boolean;
  title: ReactNode;
  status: ReactNode;
  actions: ReactNode;
  images: ReactNode;
};

export function ReservationCardLayout({
  viewMode,
  occupied,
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
          "relative grid h-full items-center py-2",
          LIST_TILE_INSET_CLASS,
          LIST_TILE_HOVER_CLASS,
          grid
            ? "grid-cols-[minmax(0,1fr)_auto] gap-x-2 gap-y-1"
            : "min-h-14 grid-cols-[minmax(0,1fr)_auto_auto] gap-x-6 gap-y-0.5",
          occupied && "bg-signal-alert/[0.06] hover:bg-signal-alert/10",
        )}
      >
        <div className="col-start-1 row-start-1 min-w-0">{title}</div>
        <div
          className={cn(
            "flex min-w-0 items-center gap-1 empty:hidden",
            grid
              ? "col-start-2 row-start-2 justify-self-end"
              : "col-start-2 row-span-2 row-start-1 gap-2",
          )}
        >
          {images}
        </div>
        <div className="col-start-1 row-start-2 min-w-0">{status}</div>
        <div
          className={cn(
            "justify-self-end",
            grid
              ? "col-start-2 row-start-1"
              : "col-start-3 row-span-2 row-start-1",
          )}
        >
          {actions}
        </div>
      </div>
    </div>
  );
}
