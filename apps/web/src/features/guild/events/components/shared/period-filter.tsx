import { PRODUCT_LOCALE } from "@lootlog/domain/locale";
import { ChevronLeft, ChevronRight, CalendarRange } from "lucide-react";
import { cn } from "cn";
import { useInFilterBar } from "@lootlog/ui/components/filter-bar-context";
import { Button } from "@lootlog/ui/components/button";
import { useTranslation } from "react-i18next";
import type { EventOverviewResponseDto } from "@lootlog/client/main";
import { EVENT_RANKING_PERIODS } from "@lootlog/domain/event-ranking-period";
import { MARGONEM_TIME_ZONE } from "@lootlog/datetime";
import type { useRankingScope } from "../../hooks/use-ranking-scope";
import { EventSelect } from "./event-select";

const periodDate = new Intl.DateTimeFormat(PRODUCT_LOCALE, {
  timeZone: MARGONEM_TIME_ZONE,
  dateStyle: "short",
});

export function PeriodFilter({
  scope,
  event,
}: {
  scope: ReturnType<typeof useRankingScope>;
  event: EventOverviewResponseDto;
}) {
  const inFilterBar = useInFilterBar();
  const { t } = useTranslation();
  const { period, setPeriod, offset, setOffset, bounds } = scope;

  return (
    <>
      <EventSelect
        icon={CalendarRange}
        label={t("events.period.label")}
        value={period}
        defaultValue={event.rankingPeriod ?? "LIFETIME"}
        values={EVENT_RANKING_PERIODS}
        describe={(value) => t(`events.period.${value}`)}
        onChange={(value) => {
          setPeriod(value);
          setOffset(0);
        }}
      />
      {bounds && (
        <div className="flex min-w-0 items-center gap-1">
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t("events.period.previous")}
            disabled={!scope.previous}
            onClick={() => setOffset(offset - 1)}
          >
            <ChevronLeft />
          </Button>
          <span
            className={cn(
              "text-center text-xs font-medium tabular-nums text-muted-foreground",
              inFilterBar ? "max-[23rem]:max-w-24" : "flex-1",
            )}
            aria-live="polite"
          >
            {periodDate.format(new Date(bounds.from))} –{" "}
            {periodDate.format(new Date(Date.parse(bounds.to) - 1))}
          </span>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t("events.period.next")}
            disabled={!offset}
            onClick={() => setOffset(offset + 1)}
          >
            <ChevronRight />
          </Button>
        </div>
      )}
    </>
  );
}
