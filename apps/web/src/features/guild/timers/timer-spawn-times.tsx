import { useTranslation } from "react-i18next";
import {
  DATE_TIME_WITH_SECONDS_FORMAT,
  timestampToDate,
} from "@/utils/date/parse-timestamp-to-date";

type TimerSpawnTimesProps = {
  minSpawnTime: string | null;
  maxSpawnTime: string | null;
  entranceClosesAt?: string | null;
};

export function TimerSpawnTimes({
  minSpawnTime,
  maxSpawnTime,
  entranceClosesAt,
}: TimerSpawnTimesProps) {
  const { t } = useTranslation();

  if (!minSpawnTime && !maxSpawnTime && !entranceClosesAt) return null;

  return (
    <dl className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs leading-5">
      {[
        { label: t("timers.details.entranceClosesAt"), at: entranceClosesAt },
        { label: t("timers.details.minSpawnTime"), at: minSpawnTime },
        { label: t("timers.details.maxSpawnTime"), at: maxSpawnTime },
      ].map(
        ({ label, at }) =>
          at && (
            <div key={label}>
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="font-semibold tabular-nums">
                <time dateTime={at}>
                  {timestampToDate(at, DATE_TIME_WITH_SECONDS_FORMAT)}
                </time>
              </dd>
            </div>
          ),
      )}
    </dl>
  );
}
