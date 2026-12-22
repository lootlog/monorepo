import type { AccessPolicy } from "@lootlog/domain/access-policy";
import { cn } from "cn";
import { LIST_TILE_INSET_CLASS } from "@lootlog/ui/lib/list-tile";
import { DisclosureSection } from "@/components/common/disclosure-section";
import { getEventStatusAtTimestamp } from "../../utils/event-activity";
import { useTranslation } from "react-i18next";
import { Link } from "@tanstack/react-router";
import { ChevronLink } from "@lootlog/ui/components/chevron-link";
import { getMapAssignmentAvailability } from "@lootlog/domain/event-map-assignment";
import {
  useGetActiveGapsForHero,
  type EventOverviewResponseDto,
  type EventMapsResponseDtoHeroNpcsItem,
} from "@lootlog/client/main";
import type { EventTimer } from "@/lib/api/event-types";
import type { PlayerPresence } from "@/lib/gateway-client";
import { isWindowActive, useWindowStatus } from "../../hooks/use-window-status";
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
  presenceData,
  timer,
  vertical,
}: {
  accessPolicy?: AccessPolicy;
  hero: EventMapsResponseDtoHeroNpcsItem;
  event: EventOverviewResponseDto;
  params: { guildId: string; eventId: string };
  actions: ReturnType<typeof useSelfAssignment>;
  currentMemberId?: number;
  presenceData?: Map<string, PlayerPresence[]>;
  timer?: EventTimer;
  vertical: boolean;
}) {
  const { t } = useTranslation();

  const status = useWindowStatus(
    timer?.minSpawnTime ?? null,
    timer?.maxSpawnTime ?? null,
  );

  const { data: activeGaps = [] } = useGetActiveGapsForHero(
    { ...params, heroId: hero.id },
    { query: { enabled: isWindowActive(status) } },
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
      title={
        <>
          {hero.npcName}
          <span className="ml-2 text-xs font-normal text-muted-foreground">
            {t(`events.guard.${hero.guardMode ?? "ASSIGNED"}`)}
          </span>
        </>
      }
      count={
        hero.maps.length +
        hero.locations.reduce((sum, location) => sum + location.maps.length, 0)
      }
      defaultOpen
      keepMounted
    >
      <div
        className={cn(
          "flex min-h-10 flex-wrap items-center justify-between gap-2 border-b border-sidebar-border py-2 text-sm",
          LIST_TILE_INSET_CLASS,
        )}
      >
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
        policy={hero}
        locations={hero.locations}
        maps={hero.maps}
        currentMemberId={currentMemberId}
        windowStatus={status}
        presenceData={presenceData}
        onSelfAssignClick={actions.assign}
        onSelfUnassignClick={actions.leave}
        assignmentDisabled={!availability.allowed}
        assignmentEnabledAt={availability.enabledAt}
        vertical={vertical}
        activeGapsMap={new Map(activeGaps.map((gap) => [gap.mapId, gap]))}
        eventEnded={eventEnded}
      />
    </DisclosureSection>
  );
}
