import type { EventListItemResponseDto } from "@lootlog/client/main";
import { cn } from "cn";
import { useTranslation } from "react-i18next";

export function EventCardMetrics({
  event,
}: {
  event: EventListItemResponseDto;
}) {
  const { t } = useTranslation();
  const { memberCount, myPlace } = event;

  if (memberCount === undefined && myPlace === undefined) return null;

  return (
    <dl
      data-slot="event-metrics"
      className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground tabular-nums"
    >
      {memberCount !== undefined && (
        <div className="flex items-center gap-1.5">
          <dt>{t("events.list.members")}</dt>
          <dd className="text-sm font-semibold text-foreground">
            {memberCount}
          </dd>
        </div>
      )}
      {myPlace !== undefined && (
        <div className="flex items-center gap-1.5">
          <dt>{t("events.list.place")}</dt>
          <dd
            className={cn(
              myPlace !== null && "text-sm font-semibold text-primary",
            )}
          >
            {myPlace === null ? t("events.list.unranked") : `#${myPlace}`}
          </dd>
        </div>
      )}
    </dl>
  );
}
