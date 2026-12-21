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
    [t("events.list.windows"), event.activeWindows],
    [t("events.list.gaps"), event.gapCount],
    [t("events.list.members"), event.memberCount],
    [
      t("events.list.place"),
      event.myPlace === null ? t("events.list.unranked") : event.myPlace,
    ],
  ] as const;

  return (
    <dl className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
      {metrics.map(([label, value]) => (
        <div key={label} className="inline-flex items-baseline gap-1">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="font-semibold tabular-nums">{value ?? EMPTY_VALUE}</dd>
        </div>
      ))}
    </dl>
  );
}
