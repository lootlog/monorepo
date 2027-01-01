import type { AccessPolicy } from "@lootlog/domain/access-policy";
import { cn } from "cn";
import { LIST_TILE_INSET_CLASS } from "@lootlog/ui/lib/list-tile";
import { DisclosureSection } from "@/components/common/disclosure-section";
import { EVENT_ERROR_KEYS } from "../../utils/event-error";
import { getEventStatusAtTimestamp } from "../../utils/event-activity";
import { useTranslation } from "react-i18next";
import { Link } from "@tanstack/react-router";
import { ChevronLink } from "@lootlog/ui/components/chevron-link";
import { getMapAssignmentAvailability } from "@lootlog/domain/event-map-assignment";
import type {
  EventOverviewResponseDto,
  EventMapsResponseDtoHeroNpcsItem,
} from "@lootlog/client/main";
import type { useMapOccupancy } from "../../hooks/queries/use-map-occupancy";
import type { EventTimer } from "@/lib/api/event-types";
import { useWindowStatus } from "../../hooks/use-window-status";
import { EventMapGrid } from "./event-map-grid";
import { HeroTimerDisplay } from "../heroes/hero-timer-display";
import type { useSelfAssignment } from "../../hooks/mutations/use-self-assignment";

export function GuardSection({
  accessPolicy,
  hero,
  event,
  params,
  actions,
  currentMemberId,
  occupancy,
  timer,
  vertical,
}: {
  accessPolicy?: AccessPolicy;
  hero: EventMapsResponseDtoHeroNpcsItem;
  event: EventOverviewResponseDto;
  params: { guildId: string; eventId: string };
  actions: ReturnType<typeof useSelfAssignment>;
  currentMemberId?: number;
  occupancy: ReturnType<typeof useMapOccupancy>;
  timer?: EventTimer;
  vertical: boolean;
}) {
  const { t } = useTranslation();

  const status = useWindowStatus(
    timer?.minSpawnTime ?? null,
    timer?.maxSpawnTime ?? null,
  );

  const availability = getMapAssignmentAvailability({
    unscoredAfterMax: hero.expiryPolicy === "RESTART",
    timer,
    assignmentTimeoutMinutes: event.assignmentTimeoutMinutes ?? 5,
    signupOpensAt: event.signupOpensAt,
  });

  const eventEnded = getEventStatusAtTimestamp(event) === "ended";

  return (
    <DisclosureSection
      title={<>{hero.npcName}</>}
      count={
        hero.maps.length +
        hero.locations.reduce((sum, location) => sum + location.maps.length, 0)
      }
      defaultOpen
      keepMounted
    >
      <div
        className={cn(
          "grid min-h-10 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 border-b border-sidebar-border py-2 text-sm",
          LIST_TILE_INSET_CLASS,
        )}
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {timer && <HeroTimerDisplay timer={timer} t={t} />}
          {status === "OPEN" ? (
            <span className="text-signal-ready">
              {t("events.guard.openWindow")}
            </span>
          ) : (
            <span
              className={
                status === "OVERDUE"
                  ? "text-signal-alert"
                  : "text-muted-foreground"
              }
            >
              {t(
                status === "OVERDUE"
                  ? "events.guard.overdue"
                  : status === "WAITING"
                    ? "events.guard.waiting"
                    : "events.guard.missing",
              )}
            </span>
          )}
          <span className="text-xs text-muted-foreground">
            {t(`events.guard.${hero.guardMode ?? "ASSIGNED"}`)}
          </span>
        </div>
        <ChevronLink
          render=<Link
            to="/$guildId/events/$eventId/heroes/$heroId"
            params={{ ...params, heroId: hero.id }}
          />
        >
          {t("events.guard.detail")}
        </ChevronLink>
      </div>
      <EventMapGrid
        accessPolicy={accessPolicy}
        policy={{ ...hero, maxSpawnTime: timer?.maxSpawnTime }}
        locations={hero.locations}
        maps={hero.maps}
        currentMemberId={currentMemberId}
        windowStatus={status}
        {...occupancy}
        actions={actions}
        assignmentDisabled={!availability.allowed}
        assignmentEnabledAt={availability.enabledAt}
        assignmentDisabledMessage={
          availability.reason && t(EVENT_ERROR_KEYS[availability.reason])
        }
        assignmentCap={event.mapAssignmentCap ?? 0}
        vertical={vertical}
        eventEnded={eventEnded}
      />
    </DisclosureSection>
  );
}
