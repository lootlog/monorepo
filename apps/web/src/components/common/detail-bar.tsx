import { TOOLBAR_BUTTON, TOOLBAR_ICON_BUTTON } from "./toolbar-button";
import {
  LIST_TILE_INSET_CLASS,
  LIST_TILE_RULE_CLASS,
} from "@lootlog/ui/lib/list-tile";
import { cn } from "cn";
import type { ReactNode } from "react";

const DETAIL_BAR_TOOLBAR_CELL_CLASS =
  "@max-[36rem]/detail-bar:h-14 @max-[36rem]/detail-bar:w-auto @max-[36rem]/detail-bar:flex-auto @max-[36rem]/detail-bar:flex-col @max-[36rem]/detail-bar:gap-1 @max-[36rem]/detail-bar:px-1 @max-[36rem]/detail-bar:text-xs";

export const DETAIL_BAR_BUTTON = {
  ...TOOLBAR_BUTTON,
  className: DETAIL_BAR_TOOLBAR_CELL_CLASS,
};

export const DETAIL_BAR_CREATE_BUTTON = {
  size: TOOLBAR_BUTTON.size,
  className: DETAIL_BAR_TOOLBAR_CELL_CLASS,
};

export const DETAIL_BAR_ICON_BUTTON = {
  ...TOOLBAR_ICON_BUTTON,
  className: DETAIL_BAR_TOOLBAR_CELL_CLASS,
};

type DetailBarProps = {
  meta: ReactNode;
  actions?: ReactNode;
};

export const DetailBar = ({ meta, actions }: DetailBarProps) => (
  <div
    data-list-tile
    className={cn(
      "@container/detail-bar relative flex flex-wrap gap-x-4 gap-y-px overflow-clip",
      LIST_TILE_RULE_CLASS,
      LIST_TILE_INSET_CLASS,
    )}
  >
    <div className="flex min-h-12 min-w-0 flex-auto flex-wrap items-center gap-x-4 gap-y-1 py-2">
      {meta}
    </div>
    {actions && (
      <div
        data-mobile-actions
        className="relative flex max-w-full max-md:w-full flex-wrap items-center justify-center gap-2 py-2 @max-[26rem]/detail-bar:has-[>:nth-child(4_of_button,[data-slot=skeleton])]:grid @max-[26rem]/detail-bar:grid-cols-2 @max-[36rem]/detail-bar:w-full before:pointer-events-none before:absolute before:-top-px before:left-[-100vw] before:h-px before:w-[200vw] before:bg-border"
      >
        {actions}
      </div>
    )}
  </div>
);
