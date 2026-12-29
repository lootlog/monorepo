export const PAGE_STICKY_TABLE_HEADER_CLASS =
  "glass-bar sticky top-(--page-sticky-top) z-10 [--glass-bar-tint:var(--sidebar)]";

export const SCROLLER_STICKY_TABLE_HEADER_CLASS =
  "glass-bar sticky top-0 z-10 [--glass-bar-tint:var(--sidebar)]";

export const FILTERED_TABLE_HEADER_CLASS =
  "glass-bar sticky top-[calc(var(--page-sticky-top)+var(--filter-bar-height,0px))] z-10 transition-none [--glass-bar-tint:var(--sidebar)]";

export const RESULTS_TABLE_MEDIA_QUERY = "(min-width: 80rem)";
