import { cn } from "cn";
import { DENSE_TEXT_CLASS } from "./typography";

export const LIST_TILE_INSET_CLASS = "px-3 sm:px-4";

export const LIST_GROUP_HEADING_CLASS =
  "flex h-9 items-center gap-2 border-b border-sidebar-border text-xs font-semibold text-muted-foreground";

export const LIST_BAND_HEADING_CLASS = `glass-bar -mt-px h-10 border-y border-border ${DENSE_TEXT_CLASS} text-foreground [--glass-bar-tint:color-mix(in_oklab,var(--muted)_45%,var(--background))]`;

export const LIST_TILE_DESCRIPTION_CLASS =
  "text-sm wrap-anywhere text-text-supporting";

export const LIST_TILE_RULE_CLASS = "isolate border-b border-sidebar-border";

export const LIST_TILE_GRID_CLASS = "-mr-px grid grid-cols-1";

export const LIST_TILE_GRID_CELL_CLASS = `${LIST_TILE_RULE_CLASS} lg:border-r`;

export const LIST_TILE_HOVER_CLASS =
  "transition-colors hover:bg-muted/40 motion-reduce:transition-none";

export const getListTileLinkClassName = (
  hasActions: boolean,
  density: "default" | "compact" = "default",
) =>
  cn(
    "flex min-w-0 flex-1 items-center self-stretch focus-ring-inset",
    density === "compact" ? "gap-2 py-1.5" : "gap-3 py-3",
    LIST_TILE_INSET_CLASS,
    hasActions && "pr-1 sm:pr-1",
  );

export const LIST_TILE_ACTIONS_CLASS =
  "flex shrink-0 items-center gap-1 pr-3 sm:pr-4";

export const WORKSPACE_LIST_ROW_CLASS = `min-h-16 gap-3 py-3 ${LIST_TILE_INSET_CLASS}`;

export const WORKSPACE_LIST_TITLE_CLASS =
  "text-sm font-semibold leading-5 wrap-anywhere";

export const WORKSPACE_LIST_META_CLASS =
  "text-xs text-muted-foreground leading-5";
