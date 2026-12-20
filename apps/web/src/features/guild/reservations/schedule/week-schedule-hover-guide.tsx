import {
  HEADER_HEIGHT,
  HOURS,
  LABEL_COLUMN_WIDTH,
  MIN_ROW_HEIGHT,
} from "./constants";
import { getDayColumnStyle } from "./week-schedule-layout";

export type WeekScheduleHoverPoint = { day: number; minutes: number };

const formatClock = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

export function WeekScheduleHoverGuide({
  point,
}: {
  point: WeekScheduleHoverPoint;
}) {
  const top = HEADER_HEIGHT + (point.minutes / 60) * MIN_ROW_HEIGHT;

  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bg-foreground/[0.035]"
        style={{
          ...getDayColumnStyle(point.day),
          top: HEADER_HEIGHT,
          height: HOURS.length * MIN_ROW_HEIGHT,
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-0 z-20 border-t border-dashed border-primary/60"
        style={{ top, left: LABEL_COLUMN_WIDTH }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-0 z-20 flex -translate-y-1/2 justify-end pr-1"
        style={{ top, width: LABEL_COLUMN_WIDTH }}
      >
        <span className="rounded-sm bg-primary px-1 text-2xs leading-4 font-medium tabular-nums text-primary-foreground">
          {formatClock(point.minutes)}
        </span>
      </div>
    </>
  );
}
