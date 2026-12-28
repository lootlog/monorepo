import { cn } from "cn";
import { EMPTY_VALUE } from "@/constants/empty-value";
import type { EventListItemResponseDto } from "@lootlog/client/main";
import { useTranslation } from "react-i18next";

export function EventCardMetrics({
  event,
}: {
  event: EventListItemResponseDto;
}) {
  const { t } = useTranslation();

  const metrics = [
    [t("events.list.windows"), event.activeWindows, "text-foreground"],
    [
      t("events.list.gaps"),
      event.gapCount,
      event.gapCount ? "text-signal-timer" : "text-foreground",
    ],
    [t("events.list.members"), event.memberCount, "text-foreground"],
    [
      t("events.list.place"),
      event.myPlace === null ? t("events.list.unranked") : event.myPlace,
      event.myPlace === null
        ? "text-muted-foreground text-xs font-normal"
        : "text-primary",
      event.myPlace === null,
    ],
  ] as const;

  return (
    <dl
      data-slot="event-metrics"
      className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs @min-[23rem]/tile:grid-cols-[1fr_1fr_1fr_1.35fr] @min-[23rem]/tile:gap-x-0 @min-[30rem]/tile:grid-cols-4"
    >
      {metrics.map(([label, value, tone, unranked]) => (
        <div
          key={label}
          className="flex min-w-0 items-center justify-between gap-1 @min-[23rem]/tile:flex-col @min-[23rem]/tile:justify-start @min-[23rem]/tile:text-center @min-[23rem]/tile:not-first:border-s"
        >
          <dt
            className={cn(
              "text-muted-foreground",
              unranked && "@max-[23rem]/tile:sr-only",
            )}
          >
            {label}
          </dt>
          <dd
            className={cn("text-sm leading-5 font-semibold tabular-nums", tone)}
          >
            {value ?? EMPTY_VALUE}
          </dd>
        </div>
      ))}
    </dl>
  );
}
