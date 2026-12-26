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

  return (
    <dl className="grid grid-cols-2 gap-1.5 text-xs @min-[34rem]/event:grid-cols-4">
      {metrics.map(([label, value, tone]) => (
        <div
          key={label}
          className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-1 rounded-control bg-foreground/5 px-3 py-2"
        >
          <dt className="text-muted-foreground">{label}</dt>
          <dd className={cn("text-sm font-semibold tabular-nums", tone)}>
            {value ?? EMPTY_VALUE}
          </dd>
        </div>
      ))}
    </dl>
  );
}
