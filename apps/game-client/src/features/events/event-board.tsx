import type { ReactNode } from "react";
import { sortByEventRoute } from "@lootlog/domain/event-route";
import { isGuardLevelEligible } from "@lootlog/domain/event-hero-visibility";
import { Capability } from "@lootlog/schema/permissions";
import { getFixedT } from "@/i18n/translation";
import { useGameStore } from "@/store/game.store";
import { EventAdministration } from "./event-administration";
import { EventPatrol, type PatrolView } from "./event-patrol";
import { canReadGuardPresence } from "./event-guard-presence";
import { EventMapList } from "./event-map-list";
import { useEventRoute } from "./event-preferences";
import type { EventTargetRef } from "./event-selection";
import { mapsForTarget } from "./use-event-updates";
import type { useEventTarget } from "./use-event-target";

const t = getFixedT("events");

type Data = ReturnType<typeof useEventTarget>;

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

  const route = useEventRoute(
    targetRef.guildId,
    targetRef.heroId,
    targetRef.eventId,
  );

  const here = useGameStore((s) => s.game?.map.id);
  const level = useGameStore((s) => s.game?.hero.level ?? 0);
  const dropDestroyLevel = useGameStore((s) => s.game?.hero.dropDestroyLevel);
  const afk = useGameStore((s) => s.game?.hero.stasis);

  const editable = connected && access.allows(Capability.LOOTLOG_EVENTS_WRITE);
  const eligible = isGuardLevelEligible(hero, level, dropDestroyLevel);

  const locations = sortByEventRoute(
    mapsForTarget(hero),
    route.maps,
    (map) => map.mapId,
  );

  const currentMap = locations.find((map) => map.mapId === here);
  const automatic = hero.guardMode === "AUTOMATIC";

  const list = (patrol?: PatrolView) => (
    <EventMapList
      key={patrol?.running ? "running" : "idle"}
      targetRef={targetRef}
      hero={hero}
      locations={locations}
      timer={timer}
      here={here}
      user={session?.user.discordId}
      memberId={memberId}
      editable={editable}
      presenceEnabled={connected && canReadGuardPresence(access)}
      manage={
        connected && access.allows(Capability.LOOTLOG_EVENTS_MANAGE_ASSIGNMENTS)
      }
      pending={mutation.isPending}
      submit={mutation.mutate}
      now={now}
      patrol={patrol}
    />
  );

  return (
    <>
      <div
        hidden={!options}
        className="ll:min-h-0 ll:overflow-y-auto ll:space-y-2 ll:p-2"
      >
        {options}
        {alerts}
        {showManagement && (
          <>
            <p className="ll:text-muted-foreground">
              {t(
                automatic
                  ? "automatic"
                  : hero.guardMode === "ACTIVE_ASSIGNED"
                    ? "activeAssigned"
                    : "assigned",
              )}
            </p>
            {connected && (
              <EventAdministration
                key={timer?.windowId ?? timer?.maxSpawnTime ?? hero.id}
                targetRef={targetRef}
                access={access}
                timer={timer}
                settlementPolicy={hero.settlementPolicy}
              />
            )}
          </>
        )}
      </div>
      <div
        className={
          options ? "ll:hidden" : "ll:flex ll:min-h-0 ll:flex-1 ll:flex-col"
        }
      >
        {!eligible && <div role="status">{t("low")}</div>}
        {afk && hero.guardMode !== "ASSIGNED" && (
          <div role="status">{t("afk")}</div>
        )}
        {mutation.isError && <div role="alert">{t("failed")}</div>}
        {!locations.length ? (
          <div>{t("noMaps")}</div>
        ) : timer ? (
          <EventPatrol
            key={timer.maxSpawnTime}
            guildId={targetRef.guildId}
            name={hero.npcName}
            level={hero.npcLvl ?? 0}
            type={hero.npcType ?? "EVENT_HERO"}
            cycle={timer.maxSpawnTime}
            target={targetRef}
            areas={locations}
            freshness={hero.patrolFreshMinutes}
            spotOverrides={currentMap?.spotOverrides}
            eligible={eligible}
            readable={canReadGuardPresence(access)}
            writable={editable}
          >
            {list}
          </EventPatrol>
        ) : (
          list()
        )}
      </div>
    </>
  );
}
