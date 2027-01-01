import type { EventListItemResponseDto } from "@lootlog/client/main";
import { ChevronLink } from "@lootlog/ui/components/chevron-link";
import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { useTranslation } from "react-i18next";

type Props = {
  event: EventListItemResponseDto;
  active: boolean;
  spawning: number | undefined;
  gaps: number | undefined;
};

export function EventCardMetrics({ event, active, spawning, gaps }: Props) {
  const { t } = useTranslation();
  const { memberCount, myPlace } = event;
  const gapCount = gaps ?? event.gapCount;
  const hasGaps = (gapCount ?? 0) > 0;

  const metrics = [
    [t("events.list.members"), memberCount],
    [
      t("events.list.place"),
      myPlace === undefined || myPlace === null ? myPlace : `#${myPlace}`,
      "text-primary",
    ],
    [t("events.list.gaps"), gapCount, hasGaps && "text-primary"],
    [t("events.list.respawning"), spawning ?? event.activeWindows],
  ] as const;

  if (!active && metrics.every(([, value]) => value === undefined)) return null;

  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
      <dl className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground tabular-nums @min-[32rem]/tile:gap-x-4">
        {metrics.map(
          ([label, value, tone]) =>
            value !== undefined && (
              <div key={label} className="flex items-center gap-1.5">
                <dt>{label}</dt>
                <dd
                  className={cn(
                    value !== null && "text-sm font-semibold text-foreground",
                    value !== null && tone,
                  )}
                >
                  {value ?? t("events.list.unranked")}
                </dd>
              </div>
            ),
        )}
      </dl>
      {active && gapCount === undefined && (
        <span className="text-xs text-muted-foreground">
          {t("events.list.unknownCoverage")}
        </span>
      )}
      {active && (
        <ChevronLink
          className="pointer-events-auto relative ms-auto"
          aria-label={t(
            hasGaps ? "events.list.showGaps" : "events.list.guard",
            { name: event.name },
          )}
          render={
            <Link
              to="/$guildId/events/$eventId/respawn-watch"
              params={{ guildId: event.guildId, eventId: event.id }}
              search={hasGaps ? { filter: "gaps" } : {}}
            />
          }
        >
          {t(hasGaps ? "events.list.showEmpty" : "events.tabs.guard")}
        </ChevronLink>
      )}
    </div>
  );
}
