import { EventAlerts } from "./event-alerts";
import { EventAlertOptions } from "./event-alert-options";
import { sortByEventRoute } from "@lootlog/domain/event-route";
import { RouteControls } from "./route-controls";
import { useEventRoute, useEventPreferences } from "./event-preferences";
import { PRODUCT_LOCALE } from "@lootlog/domain/locale";
import { EventMemberPicker } from "./event-member-picker";
import { getFixedT } from "@/i18n/translation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getListEventMapsQueryOptions,
  getListEventHeroTimersQueryOptions,
  selfAssignEventMember,
  selfUnassignEventMember,
  requestEventRelief,
  cancelEventRelief,
  acceptEventRelief,
  useGetCurrentMember,
} from "@lootlog/client/main";
import {
  AccessRequirement,
  createAccessPolicy,
} from "@lootlog/domain/access-policy";
import {
  activeEventTarget,
  isGuardLevelEligible,
} from "@lootlog/domain/event-hero-visibility";
import { Capability } from "@lootlog/schema/permissions";
import { useGameStore } from "@/store/game.store";
import { getGuildPermissionsQueryOptions } from "@/hooks/api/guild-permissions-query";
import { useSession } from "@/hooks/auth/use-session";
import { useNow } from "@/hooks/ui/use-now";
import { Button } from "@/components/ui/button";
import type { EventPin } from "./event-selection";
import { mapsForTarget, refreshEvent } from "./use-event-updates";
import { EventAdministration } from "./event-administration";
import { EventPatrol } from "./event-patrol";

const t = getFixedT("events");

const clock = new Intl.DateTimeFormat(PRODUCT_LOCALE, {
  hour: "2-digit",
  minute: "2-digit",
});

export function EventTarget({
  pin,
  shared,
  guildName,
  compact,
  background,
  skipPatrol,
  connected,
}: {
  pin: EventPin;
  shared: boolean;
  guildName: string;
  compact?: boolean;
  background?: boolean;
  skipPatrol?: boolean;
  connected: boolean;
}) {
  const route = useEventRoute(pin.guildId, pin.heroId, pin.eventId);

  const {
    failed,
    memberId,
    world,
    session,
    values,
    pins,
    here,
    level,
    dropDestroyLevel,
    afk,
    permissions,
    access,
    enabled,
    hero,
    timer,
    reviews,
    queryClient,
    mutation,
    now,
    pinned,
    toggle,
    path,
    pending,
  } = useTarget(pin, shared);

  if (background && (failed || pending || !enabled || !hero)) return null;

  if (failed)
    return (
      <Button
        size="xs"
        onClick={() => {
          void permissions.refetch();
          void refreshEvent(queryClient, pin);
        }}
      >
        {t("retry")}
      </Button>
    );

  if (pending) return <span>{t("loading")}</span>;

  if (!hero || !enabled)
    return (
      <Button size="xs" onClick={toggle} disabled={!pinned}>
        {t("missing")} · {t("unpin")}
      </Button>
    );

  const alerts = !skipPatrol && (
    <EventAlerts
      pin={pin}
      guild={guildName}
      hidden={background}
      hero={hero}
      connected={connected}
      timer={timer}
      reviews={reviews}
      access={access}
      now={now}
      recipientId={memberId}
    />
  );

  if (background) return alerts;
  const automatic = hero.guardMode === "AUTOMATIC";

  const locations = sortByEventRoute(
    mapsForTarget(hero),
    route.maps,
    (map) => map.mapId,
  );

  const currentMap = locations.find((map) => map.mapId === here);
  const ids = locations.map((map) => map.mapId);
  const editable = access.allows(Capability.LOOTLOG_EVENTS_WRITE) && connected;
  const actionPending = mutation.isPending;

  const manage = canManage();

  function canManage() {
    return (
      connected && access.allows(Capability.LOOTLOG_EVENTS_MANAGE_ASSIGNMENTS)
    );
  }

  const heading = () => {
    if (!hero) return;

    return (
      <>
        <div className="ll:flex ll:justify-between ll:gap-1 ll:items-center">
          <div>
            <strong>{hero.npcName}</strong>
            <div className="ll:text-muted-foreground">
              {guildName} · {world}
            </div>
          </div>
          <Button
            size="xs"
            variant="outline"
            aria-pressed={pinned}
            onClick={toggle}
            title={!pinned && pins.length >= 4 ? t("maxPins") : undefined}
            disabled={!pinned && pins.length >= 4}
          >
            {t(pinned ? "unpin" : "pin")}
          </Button>
        </div>
        {values.showTime && (
          <div className="ll:font-mono ll:tabular-nums">
            {timer
              ? t("window", {
                  start: clock.format(new Date(timer.minSpawnTime)),
                  end: clock.format(new Date(timer.maxSpawnTime)),
                })
              : t("closed")}
          </div>
        )}
        {timer && Date.parse(timer.maxSpawnTime) < now && (
          <div>{t("overdue")}</div>
        )}
        {!compact && (
          <div className="ll:text-muted-foreground">
            {t(
              automatic
                ? "automatic"
                : hero.guardMode === "ACTIVE_ASSIGNED"
                  ? "activeAssigned"
                  : "assigned",
            )}
          </div>
        )}
        {!isGuardLevelEligible(hero, level, dropDestroyLevel) && (
          <div role="status">{t("low")}</div>
        )}
        {afk && hero.guardMode !== "ASSIGNED" && (
          <div role="status">{t("afk")}</div>
        )}
      </>
    );
  };

  function renderControls() {
    if (!hero) return null;

    return (
      <>
        {!skipPatrol && timer && currentMap && (
          <EventPatrol
            guildId={pin.guildId}
            name={hero.npcName}
            level={hero.npcLvl ?? 0}
            type={hero.npcType ?? "EVENT_HERO"}
            cycle={timer.maxSpawnTime}
            target={pin}
            key={timer.maxSpawnTime}
            areas={locations}
            freshness={hero.patrolFreshMinutes}
            spotOverrides={currentMap.spotOverrides}
            eligible={isGuardLevelEligible(hero, level, dropDestroyLevel)}
            writable={editable}
          />
        )}
        {!compact && connected && (
          <EventAdministration
            settlementPolicy={hero.settlementPolicy}
            key={timer?.windowId ?? timer?.maxSpawnTime ?? hero.id}
            pin={pin}
            access={access}
            timer={timer}
          />
        )}
      </>
    );
  }

  return (
    <section className="ll:space-y-1.5 ll:rounded-sm ll:border ll:border-border ll:p-1.5">
      {alerts}
      {heading()}
      {!compact && <EventAlertOptions pin={pin} />}
      {locations.length === 0 && <div>{t("noMaps")}</div>}
      {mutation.isError && <div role="alert">{t("failed")}</div>}
      {locations.map((map) => {
        const params = { ...path, mapId: map.id };

        const mine = map.assignedMembers.find(
          (member) => member.userId === session?.user?.discordId,
        );

        const requests =
          map.reliefRequests?.filter(
            (item) =>
              Date.parse(item.expiresAt) > now &&
              (!item.toMemberId ||
                item.toMemberId === memberId ||
                item.memberId === mine?.id),
          ) ?? [];

        const request = requests.find((item) => item.memberId === mine?.id);

        function assignmentLabel() {
          if (!map.assignedMembers.length) return t("empty");

          return [
            values.showCount ? String(map.assignedMembers.length) : "",
            values.showNames
              ? map.assignedMembers.map((member) => member.name).join(", ")
              : "",
          ]
            .filter(Boolean)
            .join(" · ");
        }

        const volunteerActions = () => {
          const offersRelief = Boolean(mine && editable && !request);

          return (
            <>
              {mine?.reconfirmBy && editable && (
                <Button
                  size="xs"
                  disabled={
                    actionPending || Date.parse(mine.reconfirmBy) <= now
                  }
                  onClick={() =>
                    mutation.mutate(() => selfAssignEventMember(params))
                  }
                >
                  {t("renew", { at: clock.format(new Date(mine.reconfirmBy)) })}
                </Button>
              )}
              {mine && editable && (
                <Button
                  variant="link"
                  size="xs"
                  disabled={actionPending}
                  onClick={() =>
                    mutation.mutate(() =>
                      request
                        ? cancelEventRelief(params, { requestId: request.id })
                        : requestEventRelief(params, {}),
                    )
                  }
                >
                  {t(request ? "cancel" : "help")}
                </Button>
              )}
              {!automatic && (manage || offersRelief) && (
                <EventMemberPicker
                  map={map}
                  pin={pin}
                  manage={manage}
                  relief={offersRelief}
                  submit={mutation.mutate}
                  pending={actionPending}
                />
              )}
            </>
          );
        };

        return (
          <div key={map.id} className="ll:border-t ll:border-border ll:pt-1">
            <div className="ll:flex ll:items-center ll:gap-1 ll:justify-between">
              <span>
                {map.mapName}
                {here === map.mapId && (
                  <small className="ll:block ll:text-selected">
                    {t("here")}
                  </small>
                )}
              </span>
              {!automatic && editable && (
                <Button
                  disabled={actionPending}
                  variant={mine ? "secondary" : "outline"}
                  size="xs"
                  onClick={() =>
                    mutation.mutate(() =>
                      mine
                        ? selfUnassignEventMember(params)
                        : selfAssignEventMember(params),
                    )
                  }
                >
                  {t(mine ? "leave" : "join")}
                </Button>
              )}
            </div>
            {!automatic && (
              <div className="ll:text-muted-foreground">
                {assignmentLabel()}
              </div>
            )}
            {values.editRoute && (
              <RouteControls
                label={map.mapName}
                id={map.mapId}
                ids={ids}
                save={route.saveMaps}
              />
            )}
            {volunteerActions()}
            {!mine &&
              editable &&
              requests.map((item) => (
                <Button
                  key={item.id}
                  variant="outline"
                  size="xs"
                  disabled={actionPending}
                  onClick={() =>
                    mutation.mutate(() =>
                      acceptEventRelief(params, { requestId: item.id }),
                    )
                  }
                >
                  {t("take", {
                    name: map.assignedMembers.find(
                      (member) => member.id === item.memberId,
                    )?.name,
                  })}
                </Button>
              ))}
          </div>
        );
      })}
      {renderControls()}
    </section>
  );
}

function useTarget(pin: EventPin, shared: boolean) {
  const { guildId, heroId, world, eventId } = pin;
  const path = { guildId, eventId };
  const { data: session } = useSession();
  const { values, update } = useEventPreferences();
  const { pins } = values;
  const here = useGameStore((state) => state.game?.map.id);

  const dropDestroyLevel = useGameStore(
    (state) => state.game?.hero.dropDestroyLevel,
  );

  const level = useGameStore((state) => state.game?.hero.level ?? 0);
  const afk = useGameStore((state) => state.game?.hero.stasis);
  const permissions = useQuery(getGuildPermissionsQueryOptions(guildId));
  const access = createAccessPolicy({ capabilities: permissions.data ?? [] });
  const enabled = access.allowsAny(AccessRequirement.READ_EVENTS);

  const maps = useQuery({
    ...getListEventMapsQueryOptions(path, shared ? undefined : { heroId }),
    enabled,
    staleTime: 10000,
  });

  const timers = useQuery({
    ...getListEventHeroTimersQueryOptions(path),
    enabled,
    staleTime: 10000,
  });

  const target = maps.data?.heroNpcs.find((item) => item.id === heroId);
  const hero = target ? activeEventTarget(target) : undefined;

  const timer = timers.data?.find(
    (item) =>
      !item.reviewOnly &&
      (item.heroId
        ? item.heroId === heroId
        : item.npcId === hero?.npcId || item.npc.name === hero?.npcName),
  );

  const reviews = timers.data?.find((row) => row.heroId === heroId)?.reviews;
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (act: () => Promise<void>) => act(),
    onSettled: async () => {
      await refreshEvent(queryClient, pin, false);
    },
  });

  const now = useNow(15000);
  const pinned = pins.some((item) => item.heroId === heroId);

  const toggle = () =>
    update({
      pins: pinned
        ? pins.filter((item) => item.heroId !== heroId)
        : [...pins, pin],
    });

  const member = useGetCurrentMember(
    { guildId },
    { query: { enabled: enabled && hasRelief(), staleTime: 60000 } },
  );

  function hasRelief() {
    return Boolean(
      hero && mapsForTarget(hero).some((map) => map.reliefRequests?.length),
    );
  }

  const pending =
    permissions.isPending || (enabled && (maps.isPending || timers.isPending));

  return {
    failed: permissions.isError || maps.isError || timers.isError,
    memberId: member.data?.id,
    world,
    session,
    values,
    pins,
    here,
    level,
    dropDestroyLevel,
    afk,
    permissions,
    access,
    enabled,
    hero,
    timer,
    reviews,
    queryClient,
    mutation,
    now,
    pinned,
    toggle,
    path,
    pending,
  };
}
