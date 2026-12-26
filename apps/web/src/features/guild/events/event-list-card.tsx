import { NpcSearchTile } from "@/components/tiles/npc-search-tile";
import { EventListDelete } from "./event-list-delete";
import { EventCardMetrics } from "./event-card-metrics";
import { TileChevron } from "@/components/common/tile-chevron";
import { upperFirst } from "es-toolkit";
import { MetaItem } from "@/components/common/meta-item";
import {
  getListTileLinkClassName,
  LIST_TILE_ACTIONS_CLASS,
  LIST_TILE_RULE_CLASS,
  LIST_TILE_INSET_CLASS,
  LIST_TILE_HOVER_CLASS,
} from "@lootlog/ui/lib/list-tile";
import { Badge } from "@lootlog/ui/components/badge";
import { Button } from "@lootlog/ui/components/button";
import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import {
  CalendarDays,
  Globe,
  Star,
  Swords,
  Shield,
  Trophy,
} from "lucide-react";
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
  const targets = event.heroNpcs.slice(0, 3);
  const remaining = event.heroNpcs.length - targets.length;

  return (
    <div
      data-list-tile
      className={cn(
        LIST_TILE_RULE_CLASS,
        LIST_TILE_HOVER_CLASS,
        "@container/event relative group/tile",
      )}
    >
      <div className="flex items-center">
        <Link
          to="/$guildId/events/$eventId"
          params={{ guildId: guildId ?? "", eventId: event.id }}
          className={cn(
            getListTileLinkClassName(Boolean(pinActionLabel || canDeleteEvent)),
            "after:absolute after:inset-0",
          )}
        >
          <div
            className={cn(
              "relative flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted",
              isEventActive && "bg-signal-live/10",
            )}
          >
            <Trophy
              className={cn(
                "size-4 text-muted-foreground",
                isEventActive && "text-signal-live",
              )}
            />
          </div>

          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h3 className="min-w-0 wrap-anywhere text-base font-semibold">
                {event.name}
              </h3>
              <Badge variant={eventStatusVariant} size="sm">
                {t(eventStatusLabelKey)}
              </Badge>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <MetaItem icon={Globe}>{formattedWorld}</MetaItem>
              <MetaItem icon={Swords}>
                {t("events.heroes.count", {
                  count: event.heroNpcs.length,
                })}
              </MetaItem>
              <MetaItem icon={CalendarDays} className="whitespace-normal">
                {formatDateRange(
                  new Date(event.startsAt ?? event.createdAt),
                  event.endsAt ? new Date(event.endsAt) : null,
                  t("events.ongoing"),
                )}
              </MetaItem>
            </div>
          </div>

          <TileChevron />
        </Link>

        {(pinActionLabel || canDeleteEvent) && (
          <div className={cn(LIST_TILE_ACTIONS_CLASS, "relative")}>
            {isEventActive && (
              <Button
                nativeButton={false}
                variant="chip"
                size="sm"
                render={
                  <Link
                    to="/$guildId/events/$eventId/guard"
                    params={{ guildId: guildId ?? "", eventId: event.id }}
                  />
                }
                title={t("events.tabs.guard")}
                aria-label={t("events.list.guard", { name: event.name })}
              >
                <Shield className="size-4" />
                <span className="hidden sm:inline">
                  {t("events.tabs.guard")}
                </span>
              </Button>
            )}
            {pinActionLabel && (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-pressed={pinned}
                title={pinActionLabel}
                loading={isPinPending(event.id)}
                aria-label={pinActionLabel}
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
          </div>
        )}
      </div>
      {showStats && (
        <div
          className={cn(
            "pointer-events-none space-y-2 pb-3",
            LIST_TILE_INSET_CLASS,
          )}
        >
          {targets.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              {targets.map((hero) => (
                <span
                  key={hero.id}
                  className="flex min-w-0 items-center gap-1.5 text-xs font-medium"
                >
                  {hero.npcIcon && (
                    <NpcSearchTile icon={hero.npcIcon} className="max-h-8" />
                  )}
                  <span className="wrap-anywhere">{hero.npcName}</span>
                </span>
              ))}
              {remaining > 0 && (
                <span className="text-xs text-muted-foreground">
                  +{remaining}
                </span>
              )}
            </div>
          )}
          <EventCardMetrics event={event} />
        </div>
      )}
    </div>
  );
};
