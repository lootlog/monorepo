import { getFixedT } from "@/i18n/translation";
import type { PatrolProps } from "./use-patrol";

const t = getFixedT("events");

export function PatrolMeter({
  areas,
  done,
  running,
}: {
  areas: NonNullable<PatrolProps["areas"]>;
  done: number;
  running: boolean;
}) {
  const total = areas.length;

  return (
    <>
      <span className="ll:text-[11px] ll:tabular-nums">
        {done}/{total}
      </span>
      <span
        role="progressbar"
        aria-label={t("patrolProgress", { seen: done, total })}
        aria-valuenow={done}
        aria-valuemin={0}
        aria-valuemax={total}
        className="ll:flex ll:h-[5px] ll:min-w-0 ll:flex-1 ll:gap-px ll:overflow-hidden ll:rounded-xs"
      >
        {total <= 16 ? (
          areas.map((area, index) => (
            <span
              key={area.mapId}
              className={
                index >= done
                  ? "ll:flex-1 ll:bg-white/15"
                  : running
                    ? "ll:flex-1 ll:bg-emerald-300"
                    : "ll:flex-1 ll:bg-selected"
              }
            />
          ))
        ) : (
          <span className="ll:flex-1 ll:bg-white/15">
            <span
              className={
                running
                  ? "ll:block ll:h-full ll:bg-emerald-300"
                  : "ll:block ll:h-full ll:bg-selected"
              }
              style={{ width: (100 * done) / total + "%" }}
            />
          </span>
        )}
      </span>
    </>
  );
}
