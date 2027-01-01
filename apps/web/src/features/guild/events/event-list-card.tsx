import { NpcSearchTile } from "@/components/tiles/npc-search-tile";
import { EventListDelete } from "./event-list-delete";
import { EventCardMetrics } from "./event-card-metrics";
import { WorkspaceListTile } from "@/components/common/workspace-list-tile";
import { upperFirst } from "es-toolkit";
import { Badge } from "@lootlog/ui/components/badge";
import { Button } from "@lootlog/ui/components/button";
import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { Star, Shield, Trophy } from "lucide-react";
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

  const { labelKey: eventStatusLabelKey, badgeVariant: eventStatusVariant } =
    EVENT_STATUS_PRESENTATION[eventStatus];

  const formattedWorld = upperFirst(event.world);

  const pinned = isPinned(event.id);
  const pinAction = eventPinLabel(isEventActive, pinned);
  const pinActionLabel = pinAction && t(pinAction);

  const showStats = isEventActive || pinned;

  const hasMetrics = [
    event.activeWindows,
    event.gapCount,
    event.memberCount,
    event.myPlace,
  ].some((value) => value !== undefined);

  const targets = event.heroNpcs.slice(0, 3);
  const remaining = event.heroNpcs.length - targets.length;

  return (
    <WorkspaceListTile
      title={event.name}
      summary={showStats && hasMetrics && <EventCardMetrics event={event} />}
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
            {isEventActive && (
              <Button
                nativeButton={false}
                variant="ghost"
                size="icon-sm"
                render={
                  <Link
                    to="/$guildId/events/$eventId/respawn-watch"
                    params={{ guildId: guildId ?? "", eventId: event.id }}
                  />
                }
                title={t("events.tabs.guard")}
                aria-label={t("events.list.guard", { name: event.name })}
              >
                <Shield className="size-4" />
              </Button>
            )}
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
      {showStats && targets.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {targets.map((hero) => (
            <span
              key={hero.id}
              className="flex min-w-0 items-center gap-1.5 text-xs leading-5 text-text-supporting"
            >
              {hero.npcIcon && (
                <NpcSearchTile icon={hero.npcIcon} className="max-h-8" />
              )}
              <span className="wrap-anywhere">{hero.npcName}</span>
            </span>
          ))}
          {remaining > 0 && (
            <span className="text-xs text-muted-foreground">+{remaining}</span>
          )}
        </div>
      )}
    </WorkspaceListTile>
  );
};
