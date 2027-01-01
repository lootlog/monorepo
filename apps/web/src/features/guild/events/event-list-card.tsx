import { EventCardTargets } from "./event-card-targets";
import { useEventCardTimers } from "./use-event-card-timers";
import { EventListDelete } from "./event-list-delete";
import { EventCardWatch } from "./event-card-watch";
import { EventCardMetrics } from "./event-card-metrics";
import { WorkspaceListTile } from "@/components/common/workspace-list-tile";
import { upperFirst } from "es-toolkit";
import { Badge } from "@lootlog/ui/components/badge";
import { Button } from "@lootlog/ui/components/button";
import { cn } from "cn";
import { Star, Trophy } from "lucide-react";
import type { useEventList } from "./use-event-list";
import {
  EVENT_STATUS_PRESENTATION,
  eventPinLabel,
  getEventStatusAtTimestamp,
} from "./utils/event-activity";
import { formatDateRange } from "./utils/format-date";
import { PINNED_STAR_CLASS } from "@/components/common/pinned-star";

type Props = Pick<
  ReturnType<typeof useEventList>,
  | "currentTimestamp"
  | "t"
  | "isPinned"
  | "guildId"
  | "isPinPending"
  | "togglePin"
  | "canDeleteEvent"
  | "setEventToDelete"
> & { event: ReturnType<typeof useEventList>["filteredEvents"][number] };

export const EventListCard = ({
  event,
  currentTimestamp,
  t,
  isPinned,
  guildId,
  isPinPending,
  togglePin,
  canDeleteEvent,
  setEventToDelete,
}: Props) => {
  const eventStatus = getEventStatusAtTimestamp(event, currentTimestamp);
  const isEventActive = eventStatus === "active";

  const { timers, spawning, gaps } = useEventCardTimers(
    isEventActive ? event.targetTimers : undefined,
  );

  const { labelKey: eventStatusLabelKey, badgeVariant: eventStatusVariant } =
    EVENT_STATUS_PRESENTATION[eventStatus];

  const formattedWorld = upperFirst(event.world);

  const pinned = isPinned(event.id);
  const pinAction = eventPinLabel(isEventActive, pinned);
  const pinActionLabel = pinAction && t(pinAction);

  const showStats = isEventActive || pinned;

  return (
    <WorkspaceListTile
      title={event.name}
      summary={
        isEventActive && (
          <EventCardWatch
            guildId={guildId ?? ""}
            event={event}
            spawning={spawning}
            gaps={gaps}
          />
        )
      }
      icon={Trophy}
      link={{
        to: "/$guildId/events/$eventId",
        params: { guildId: guildId ?? "", eventId: event.id },
      }}
      status={
        <Badge variant={eventStatusVariant} size="sm">
          {t(eventStatusLabelKey)}
        </Badge>
      }
      metadata={
        <>
          <span className="min-w-0 wrap-anywhere">
            {formattedWorld} ·{" "}
            {t("events.heroes.count", { count: event.heroNpcs.length })}
          </span>
          <span>
            {formatDateRange(
              new Date(event.startsAt ?? event.createdAt),
              event.endsAt ? new Date(event.endsAt) : null,
              t("events.ongoing"),
            )}
          </span>
        </>
      }
      actions={
        (pinActionLabel || canDeleteEvent) && (
          <>
            {pinActionLabel && (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-pressed={pinned}
                title={pinActionLabel}
                loading={isPinPending(event.id)}
                aria-label={`${pinActionLabel} · ${event.name}`}
                disabled={isPinPending(event.id)}
                onClick={() => togglePin(event)}
              >
                <Star
                  className={cn(
                    "size-4 text-muted-foreground",
                    pinned && PINNED_STAR_CLASS,
                  )}
                />
              </Button>
            )}
            {canDeleteEvent && (
              <EventListDelete
                name={event.name}
                onClick={() => setEventToDelete(event)}
              />
            )}
          </>
        )
      }
    >
      {showStats && event.heroNpcs.length > 0 && (
        <EventCardTargets heroes={event.heroNpcs} timers={timers} />
      )}
      {showStats && <EventCardMetrics event={event} />}
    </WorkspaceListTile>
  );
};
