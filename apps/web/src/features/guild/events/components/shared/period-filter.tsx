import { Button } from "@lootlog/ui/components/button";
import { useTranslation } from "react-i18next";
import type { EventOverviewResponseDto } from "@lootlog/client/main";
import { EVENT_RANKING_PERIODS } from "@lootlog/domain/event-ranking-period";
import { MARGONEM_TIME_ZONE } from "@lootlog/datetime";
import type { useRankingScope } from "../../hooks/use-ranking-scope";
import { EventSelect } from "./event-select";

export function PeriodFilter({
  scope,
  event,
}: {
  scope: ReturnType<typeof useRankingScope>;
  event: EventOverviewResponseDto;
}) {
  const { t } = useTranslation();
  const { period, setPeriod, offset, setOffset, bounds } = scope;

  return (
    <>
      <EventSelect
        label={t("events.period.label")}
        value={period}
        values={EVENT_RANKING_PERIODS}
        describe={(value) => t(`events.period.${value}`)}
        onChange={(value) => {
          setPeriod(value);
          setOffset(0);
        }}
      />
      {bounds && (
        <>
          <Button
            variant="chip"
            disabled={
              Date.parse(bounds.from) <=
              Date.parse(event.startsAt ?? event.createdAt)
            }
            onClick={() => setOffset(offset - 1)}
          >
            {t("events.period.previous")}
          </Button>
          <span className="py-2 text-sm">
            {new Date(bounds.from).toLocaleDateString(undefined, {
              timeZone: MARGONEM_TIME_ZONE,
            })}{" "}
            –{" "}
            {new Date(Date.parse(bounds.to) - 1).toLocaleDateString(undefined, {
              timeZone: MARGONEM_TIME_ZONE,
            })}
          </span>
          <Button
            variant="chip"
            disabled={!offset}
            onClick={() => setOffset(offset + 1)}
          >
            {t("events.period.next")}
          </Button>
        </>
      )}
    </>
  );
}
