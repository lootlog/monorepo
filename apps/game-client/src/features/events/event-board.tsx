import type { ReactNode } from "react";
import { isGuardLevelEligible } from "@lootlog/domain/event-hero-visibility";
import { Capability } from "@lootlog/schema/permissions";
import { getFixedT } from "@/i18n/translation";
import { useGameStore } from "@/store/game.store";
import { EventAdministration } from "./event-administration";
import { getEventErrorLabel } from "./event-error-label";
import { canReadGuardPresence } from "./event-guard-presence";
import { EventMapList } from "./event-map-list";
import type { EventTargetRef } from "./event-selection";
import { mapsForTarget } from "./use-event-updates";
import { useEventSignup } from "./use-event-signup";
import type { useEventTarget } from "./use-event-target";

const t = getFixedT("events");

type Data = ReturnType<typeof useEventTarget>;

function guardLabel(mode: NonNullable<Data["hero"]>["guardMode"]) {
  if (mode === "AUTOMATIC") return t("automatic");

  return t(mode === "ACTIVE_ASSIGNED" ? "activeAssigned" : "assigned");
}

function managementMode(
  connected: boolean,
  showManagement: boolean,
  options: ReactNode,
  automatic: boolean,
  access: Data["access"],
  status: ReturnType<typeof useEventSignup>["status"],
) {
  if (!connected) return null;

  if (showManagement) return "settings";

  if (
    options ||
    automatic ||
    !access.allows(Capability.LOOTLOG_EVENTS_MANAGE_WINDOWS)
  )
    return null;

  return status === "NO_TIMER" || status === "OVERDUE" ? "recovery" : null;
}

export function EventBoard({
  targetRef,
  connected,
  options,
  showManagement,
  alerts,
  data,
  hero,
}: {
  targetRef: EventTargetRef;
  connected: boolean;
  options: ReactNode;
  showManagement: boolean;
  alerts: ReactNode;
  data: Data;
  hero: NonNullable<Data["hero"]>;
}) {
  const { session, memberId, access, timer, now, mutation } = data;

  const here = useGameStore((s) => s.game?.map.id);
  const level = useGameStore((s) => s.game?.hero.level ?? 0);
  const dropDestroyLevel = useGameStore((s) => s.game?.hero.dropDestroyLevel);
  const afk = useGameStore((s) => s.game?.hero.stasis);

  const editable = connected && access.allows(Capability.LOOTLOG_EVENTS_WRITE);
  const eligible = isGuardLevelEligible(hero, level, dropDestroyLevel);

  const locations = mapsForTarget(hero);
  const automatic = hero.guardMode === "AUTOMATIC";

  const { signupNotice, assignmentCap, status, previewSignup } = useEventSignup(
    targetRef,
    hero,
    timer,
    now,
  );

  const mode = managementMode(
    connected,
    showManagement,
    options,
    automatic,
    access,
    status,
  );

  return (
    <>
      <div
        hidden={!options && !mode}
        className="ll:min-h-0 ll:overflow-y-auto ll:space-y-2 ll:p-2"
      >
        {options}
        {alerts}
        {showManagement && (
          <p className="ll:text-muted-foreground">
            {guardLabel(hero.guardMode)}
          </p>
        )}
        {mode && (
          <EventAdministration
            key={timer?.windowId ?? timer?.maxSpawnTime ?? hero.id}
            targetRef={targetRef}
            access={access}
            timer={timer}
            settlementPolicy={hero.settlementPolicy}
            now={now}
            recovery={mode === "recovery"}
            previewSignup={automatic ? undefined : previewSignup}
          />
        )}
      </div>
      <div
        className={
          options ? "ll:hidden" : "ll:flex ll:min-h-0 ll:flex-1 ll:flex-col"
        }
      >
        {!eligible && (
          <div role="status" className="ll:shrink-0 ll:px-2 ll:py-1">
            {t("low")}
          </div>
        )}
        {afk && hero.guardMode !== "ASSIGNED" && (
          <div role="status" className="ll:shrink-0 ll:px-2 ll:py-1">
            {t("afk")}
          </div>
        )}
        {mutation.isError && (
          <div
            role="alert"
            className="ll:shrink-0 ll:px-2 ll:py-1 ll:text-destructive"
          >
            {t(getEventErrorLabel(mutation.error))}
          </div>
        )}
        {!locations.length ? (
          <div className="ll:p-2">{t("noMaps")}</div>
        ) : (
          <EventMapList
            targetRef={targetRef}
            hero={hero}
            locations={locations}
            timer={timer}
            here={here}
            user={session?.user.discordId}
            memberId={memberId}
            editable={editable}
            signupNotice={signupNotice}
            assignmentCap={assignmentCap}
            presenceEnabled={connected && canReadGuardPresence(access)}
            manage={
              connected &&
              access.allows(Capability.LOOTLOG_EVENTS_MANAGE_ASSIGNMENTS)
            }
            pending={mutation.isPending}
            submit={mutation.mutate}
            now={now}
          />
        )}
      </div>
    </>
  );
}
