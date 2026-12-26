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
      "text-primary",
    ],
  ] as const;

  if (metrics.every(([, value]) => value === undefined)) return null;

  return (
    <dl className="grid gap-x-5 gap-y-1 text-xs @min-[21rem]/tile:grid-cols-2 @min-[41rem]/tile:grid-cols-4">
      {metrics.map(([label, value, tone]) => (
        <div
          key={label}
          className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-2 @min-[41rem]/tile:justify-start"
        >
          <dt className="text-muted-foreground">{label}</dt>
          <dd className={cn("font-semibold tabular-nums", tone)}>
            {value ?? EMPTY_VALUE}
          </dd>
        </div>
      ))}
    </dl>
  );
}
