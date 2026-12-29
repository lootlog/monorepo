export const BATTLE_DETAIL_OVERVIEW_RAIL_MEDIA_QUERY = "(min-width: 100rem)";

export const BATTLE_DETAIL_CONTENT_CLASS_NAME = "flex flex-col xl:h-full";

export const BATTLE_DETAIL_COLUMNS_CLASS_NAME = "flex flex-col";

const BATTLE_DETAIL_GRID_CLASS_NAME = "grid min-h-0 flex-1 grid-rows-1";

export const getBattleDetailGridClassName = ({
  hasOverviewRail,
  hasRail,
}: {
  hasOverviewRail: boolean;
  hasRail: boolean;
}) => {
  if (hasOverviewRail && hasRail) {
    return `${BATTLE_DETAIL_GRID_CLASS_NAME} grid-cols-[20rem_minmax(0,1fr)_minmax(24rem,34%)]`;
  }

  if (hasOverviewRail) {
    return `${BATTLE_DETAIL_GRID_CLASS_NAME} grid-cols-[20rem_minmax(0,1fr)]`;
  }

  return `${BATTLE_DETAIL_GRID_CLASS_NAME} grid-cols-[minmax(0,1fr)_minmax(22rem,37%)]`;
};

const BATTLE_DETAIL_COLUMN_CLASS_NAME =
  "@container min-w-0 h-full min-h-0 [&>[data-slot=scroll-area-viewport]]:isolate";

export const BATTLE_DETAIL_OVERVIEW_RAIL_CLASS_NAME = `${BATTLE_DETAIL_COLUMN_CLASS_NAME} border-r border-border`;

export const BATTLE_DETAIL_CENTER_CLASS_NAME =
  "flex h-full min-h-0 min-w-0 flex-col [&>:where(:not(:first-child))]:border-t [&>:where(:not(:first-child))]:border-border";

export const BATTLE_DETAIL_LOG_SCROLLER_CLASS_NAME =
  "min-h-0 flex-1 [&>[data-slot=scroll-area-viewport]]:isolate";

export const BATTLE_DETAIL_RAIL_CLASS_NAME = `${BATTLE_DETAIL_COLUMN_CLASS_NAME} border-l border-border`;

export const BATTLE_DETAIL_PANELS_UNDER_TABS_CLASS_NAME =
  "[--filter-bar-height:var(--band-tabs-height)]";

export const BATTLE_DETAIL_TABS_CLASS_NAME =
  "glass-bar sticky top-(--page-sticky-top) z-30";
