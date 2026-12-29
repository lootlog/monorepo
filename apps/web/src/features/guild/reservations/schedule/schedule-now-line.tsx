import type { CSSProperties, Ref } from "react";

type ScheduleNowLineProps = {
  style: CSSProperties;
  ref?: Ref<HTMLDivElement>;
};

export const ScheduleNowLine = ({ style, ref }: ScheduleNowLineProps) => (
  <div
    ref={ref}
    aria-hidden="true"
    className="pointer-events-none absolute -mt-px h-0.5"
    style={style}
  >
    <span className="absolute inset-0 z-1 bg-destructive" />
    <span className="absolute top-1/2 -left-1 z-20 size-2 -translate-y-1/2 rounded-full bg-destructive" />
  </div>
);
