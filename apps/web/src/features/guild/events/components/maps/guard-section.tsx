import type { AccessPolicy } from "@lootlog/domain/access-policy";
import { useTranslation } from "react-i18next";
import { Link } from "@tanstack/react-router";
import { ChevronLink } from "@lootlog/ui/components/chevron-link";
import { getMapAssignmentAvailability } from "@lootlog/domain/event-map-assignment";
import type {
  EventOverviewResponseDto,
  EventMapsResponseDtoHeroNpcsItem,
} from "@lootlog/client/main";
import type { EventTimer } from "@/lib/api/event-types";
import type { PlayerPresence } from "@/lib/gateway-client";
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

  const availability = getMapAssignmentAvailability({
    unscoredAfterMax: hero.expiryPolicy === "RESTART",
    timer,
    assignmentTimeoutMinutes: event.assignmentTimeoutMinutes ?? 5,
    signupOpensAt: event.signupOpensAt,
  });

  return (
    <details open className="border-b border-border">
      <summary className="focus-ring-inset cursor-pointer bg-muted/30 px-3 py-2 wrap-anywhere text-sm font-medium">
        {hero.npcName} · {t(`events.guard.${hero.guardMode ?? "ASSIGNED"}`)}
      </summary>
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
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
      />
    </details>
  );
}
