import { TOOLBAR_BUTTON, TOOLBAR_ICON_BUTTON } from "./toolbar-button";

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
