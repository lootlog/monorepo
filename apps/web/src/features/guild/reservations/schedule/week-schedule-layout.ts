import type { ReservationSegment } from "./types";
import {
  DAYS,
  LABEL_COLUMN_WIDTH,
  MIN_ROW_HEIGHT,
  SCHEDULE_BAR_HEIGHT,
} from "./constants";

export const getDayColumnStyle = (day: number) => ({
  left: `calc(${(day / DAYS.length) * 100}% + ${LABEL_COLUMN_WIDTH * (1 - day / DAYS.length)}px)`,
  width: `calc(${100 / DAYS.length}% - ${LABEL_COLUMN_WIDTH / DAYS.length}px)`,
});

export const getDayLaneStyle = ({
  lane,
  laneCount,
  startHour,
  durationHours,
}: ReservationSegment) => ({
  left: `calc(${(lane / laneCount) * 100}% + ${LABEL_COLUMN_WIDTH * (1 - lane / laneCount)}px + 1px)`,
  width: `calc(${100 / laneCount}% - ${LABEL_COLUMN_WIDTH / laneCount + 2}px)`,
  top: startHour * MIN_ROW_HEIGHT + 1,
  height: Math.max(24, durationHours * MIN_ROW_HEIGHT - 2),
});

export const WEEK_DAY_HEADING_TOP = `calc(var(--page-sticky-top) + ${SCHEDULE_BAR_HEIGHT})`;
