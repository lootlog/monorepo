import { DAYS, LABEL_COLUMN_WIDTH, SCHEDULE_BAR_HEIGHT } from "./constants";

export const getDayColumnStyle = (day: number) => ({
  left: `calc(${(day / DAYS.length) * 100}% + ${LABEL_COLUMN_WIDTH * (1 - day / DAYS.length)}px)`,
  width: `calc(${100 / DAYS.length}% - ${LABEL_COLUMN_WIDTH / DAYS.length}px)`,
});

export const WEEK_DAY_HEADING_TOP = `calc(var(--page-sticky-top) + ${SCHEDULE_BAR_HEIGHT})`;
