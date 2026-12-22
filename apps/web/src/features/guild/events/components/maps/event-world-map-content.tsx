import type { AccessPolicy } from "@lootlog/domain/access-policy";
import { WorldAtlas } from "@lootlog/ui/components/world-atlas";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@lootlog/ui/components/tabs";
import { PatrolStatus } from "./patrol-status";
import { PatrolVisits } from "./patrol-visits";
import { WorldMapSelection } from "./world-map-selection";
import { useQuery } from "@tanstack/react-query";
import { Capability } from "@lootlog/schema/permissions";
import { PatrolRouteEditor } from "./patrol-route-editor";
import { usePatrolRoute } from "./use-patrol-route";
import { patrolPositions } from "./patrol-positions";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import { useGetWorldMap, getGetWorldMapQueryKey } from "@lootlog/client/main";
import { WorldMap } from "@lootlog/ui/components/world-map";
import {
  patrolFreshMs,
  EVENT_PATROL_FRESH_MS,
} from "@lootlog/protocol/realtime";
import type { EventHeroNpc, EventMap } from "@/lib/api/event-types";
import { useGateway } from "@/hooks/utils/use-gateway";
import type { PlayerPresence } from "@/lib/gateway-client";
import { useGuildPermissions } from "@/hooks/api/use-guild-permissions";
import { EventSpotEditor } from "./event-spot-editor";
import { canManageEvent, canJoinEvent } from "../../utils/event-access";
import { isCoverageGap, getMapStatus } from "./map-status";

const watchVisibility = (notify: () => void) => {
  document.addEventListener("visibilitychange", notify);

  return () => document.removeEventListener("visibilitychange", notify);
};

const pageVisible = () => document.visibilityState === "visible";

export interface EventWorldMapProps {
  operationPolicy?: AccessPolicy;
  organizationId: string;
  world: string;
  eventId: string;
  maxSpawnTime?: string;
  hero: EventHeroNpc;
  presence?: Map<string, PlayerPresence[]>;
  memberId?: number;
  disabled: boolean;
  assign: (id: string) => void;
  unassign: (id: string) => void;
}

function useMapPatrol(
  {
    organizationId,
    world,
    eventId,
    maxSpawnTime,
    hero,
    presence,
    memberId,
  }: Omit<EventWorldMapProps, "disabled" | "assign" | "unassign">,
  active: EventMap | undefined,
  inView: boolean,
  route: EventMap[],
) {
  const { socket, connected, joined } = useGateway();
  const [viewerId] = useState(() => crypto.randomUUID());
  const [positionsEnabled, setPositionsEnabled] = useState(false);
  const { data: policy } = useGuildPermissions();
  const cycle = maxSpawnTime ? Date.parse(maxSpawnTime) : 0;

  const request = patrolRequest(
    organizationId,
    world,
    eventId,
    hero,
    active,
    route,
    cycle,
  );

  const {
    npcType,
    npcLevel,
    npcName,
    mapId,
    target: { heroId },
  } = request;

  const visible = useSyncExternalStore(watchVisibility, pageVisible);

  const live =
    inView &&
    connected &&
    joined &&
    visible &&
    !!active &&
    !!cycle &&
    !!policy?.allows(Capability.LOOTLOG_PRESENCE_LOCATION_READ) &&
    !!policy.allows(Capability.LOOTLOG_ONLINE_PLAYERS_READ);

  const watch = live && positionsEnabled;

  const patrol = useQuery({
    queryKey: [
      "event.patrol",
      request,
      memberId,
      live,
      watch ? viewerId : null,
    ],
    enabled: live,
    queryFn: () =>
      socket.patrolSnapshot({
        ...request,
        ...(watch && { viewer: { id: viewerId, watch: true } }),
      }),
    refetchInterval: watch ? 1500 : 15000,
    retry: false,
    gcTime: 0,
  });

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- release the remote viewer lease when the visible map or subscription changes
  useEffect(() => {
    if (!watch) return;

    return () => {
      if (socket.connected)
        void socket
          .patrolSnapshot({
            organizationId,
            world,
            mapId,
            npcName,
            npcLevel,
            npcType,
            cycle,
            target: { eventId, heroId },
            viewer: { id: viewerId, watch: false },
          })
          .catch(() => undefined);
    };
  }, [
    socket,
    watch,
    viewerId,
    organizationId,
    world,
    mapId,
    npcName,
    npcLevel,
    npcType,
    cycle,
    eventId,
    heroId,
  ]);

  const freshMs = patrolFreshMs(hero.patrolFreshMinutes);

  const snapshot = live && patrol.isSuccess ? patrol.data : undefined;

  const records = snapshot
    ? snapshot.records.filter(
        (record) =>
          record.kind === "visit" ||
          record.kind === "complete" ||
          snapshot.at - record.at <
            (record.kind === "runner" ? EVENT_PATROL_FRESH_MS : freshMs),
      )
    : [];

  const checked = new Set(
    records.flatMap((record) =>
      record.kind === "point" && record.point !== undefined
        ? [record.point]
        : [],
    ),
  );

  const mapRead = records.find((record) => record.kind === "map");

  const positions =
    watch && active && presence
      ? patrolPositions(active, world, presence, records, snapshot?.positions)
      : [];

  return {
    checked,
    mapRead,
    positions,
    live,
    patrol,
    snapshot,
    records,
    positionsEnabled,
    setPositionsEnabled,
  };
}

export function EventWorldMapContent({
  operationPolicy,
  organizationId,
  world,
  eventId,
  maxSpawnTime,
  hero,
  presence,
  memberId,
  disabled,
  assign,
  unassign,
}: EventWorldMapProps) {
  const { t } = useTranslation();
  const { inView, observe } = useMapVisibility();
  const [selected, select] = useState<number>();
  const { route, params } = mapRequest(hero);

  const maps = useGetWorldMap(params, {
    query: {
      queryKey: getGetWorldMapQueryKey(params),
      staleTime: 3600000,
    },
  });

  const personal = usePatrolRoute(
    JSON.stringify([
      "events.route",
      memberId,
      organizationId,
      world,
      eventId,
      hero.id,
    ]),
    hero,
    route,
    selected,
    maps.data,
  );

  const { areas, area } = personal;
  const active = route.find((m) => m.mapId === area?.mapId);

  const editableMap = editableTargetMap(
    canManageEvent(operationPolicy),
    hero,
    route,
    selected,
    active,
  );

  const {
    checked,
    mapRead,
    positions,
    live,
    patrol,
    snapshot,
    records,
    positionsEnabled,
    setPositionsEnabled,
  } = useMapPatrol(
    { organizationId, world, eventId, maxSpawnTime, hero, presence, memberId },
    active,
    inView,
    route,
  );

  const { status, gaps } = patrolLabels(route, presence, hero, snapshot, t);

  const canAssign =
    hero.guardMode !== "AUTOMATIC" && canJoinEvent(operationPolicy);

  return (
    <div
      ref={observe}
      className="flex min-w-0 flex-col gap-3 border-b border-sidebar-border bg-muted/10 p-3 text-sm sm:p-4"
    >
      {active && areas && (
        <WorldMapSelection
          map={active}
          areas={areas}
          status={status}
          select={select}
          mine={active.assignedMembers.some((member) => member.id === memberId)}
          canAssign={canAssign}
          disabled={disabled}
          assign={assign}
          unassign={unassign}
        />
      )}
      <Tabs defaultValue="map" className="min-w-0 gap-3">
        <TabsList
          variant="underline"
          aria-label={t("events.atlas.views")}
          className="sm:px-0"
        >
          <TabsTrigger value="map">{t("events.atlas.viewMap")}</TabsTrigger>
          <TabsTrigger value="links">{t("events.atlas.viewLinks")}</TabsTrigger>
          {memberId !== undefined && (
            <TabsTrigger value="route">{t("events.atlas.route")}</TabsTrigger>
          )}
          {editableMap && (
            <TabsTrigger value="spots">
              {t("events.atlas.viewSpots")}
            </TabsTrigger>
          )}
        </TabsList>
        <TabsContent value="map">
          <WorldMap
            areas={areas}
            checked={checked}
            checkedMap={!!mapRead}
            positions={positions}
            error={maps.isError}
            retry={() => void maps.refetch()}
            selected={selected}
            onSelect={select}
            npcName={hero.npcName}
            level={hero.npcLvl}
            toolbar={
              <h4 className="min-w-0 flex-1 truncate font-medium">
                {area?.name}
              </h4>
            }
            details={
              live && (
                <PatrolStatus
                  snapshot={snapshot}
                  records={records}
                  failed={patrol.isError}
                  positionsEnabled={positionsEnabled}
                  setPositionsEnabled={setPositionsEnabled}
                  minutes={hero.patrolFreshMinutes}
                />
              )
            }
          />
        </TabsContent>
        <TabsContent value="links">
          <WorldAtlas
            areas={areas}
            selected={area?.mapId}
            onSelect={select}
            status={status}
            gaps={gaps}
          />
        </TabsContent>
        {memberId !== undefined && (
          <TabsContent value="route" className="flex flex-col gap-4">
            <PatrolRouteEditor
              route={personal.route}
              save={personal.save}
              reset={personal.reset}
              areas={areas}
              ordered={personal.ordered}
              active={area}
              select={select}
            />
            {snapshot?.visits && (
              <PatrolVisits snapshot={snapshot} route={route} select={select} />
            )}
          </TabsContent>
        )}
        {editableMap && (
          <TabsContent value="spots" keepMounted>
            <EventSpotEditor
              key={JSON.stringify([
                editableMap.id,
                editableMap.spotOverrides,
                area?.mapId,
              ])}
              guildId={organizationId}
              eventId={eventId}
              map={editableMap}
              area={editableMap.mapId === area?.mapId ? area : undefined}
            />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}

function editableTargetMap(
  manager: boolean,
  hero: EventHeroNpc,
  route: EventMap[],
  selected: number | undefined,
  active: EventMap | undefined,
) {
  if (!manager || hero.npcType === "EVENT_HERO") return undefined;

  return route.find((m) => m.mapId === selected) ?? active ?? route[0];
}

function patrolRequest(
  organizationId: string,
  world: string,
  eventId: string,
  hero: EventHeroNpc,
  active: EventMap | undefined,
  route: EventMap[],
  cycle: number,
) {
  return {
    organizationId,
    world,
    mapId: active?.mapId ?? 0,
    npcName: hero.npcName,
    npcLevel: hero.npcLvl ?? 0,
    npcType: hero.npcType ?? "EVENT_HERO",
    target: { eventId, heroId: hero.id },
    freshMinutes: hero.patrolFreshMinutes ?? 5,
    ...(route.length <= 128 && { route: route.map((item) => item.mapId) }),
    cycle,
  };
}

function useMapVisibility() {
  const [inView, setInView] = useState(false);

  function observe(node: HTMLDivElement | null) {
    if (!node || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver((entries) =>
      setInView(Boolean(entries[entries.length - 1]?.isIntersecting)),
    );

    observer.observe(node);

    return () => observer.disconnect();
  }

  return { inView, observe };
}

export const heroRoute = (hero: EventHeroNpc) => [
  ...(hero.locations ?? []).flatMap((group) => group.maps),
  ...(hero.maps ?? []),
];

function mapRequest(hero: EventHeroNpc) {
  const route = heroRoute(hero);

  const params = {
    npcName: hero.npcName,
    ids: route.map((m) => m.mapId).join(",") || undefined,
  };

  return { route, params };
}

function patrolLabels(
  route: EventMap[],
  presence: EventWorldMapProps["presence"],
  hero: EventHeroNpc,
  snapshot: ReturnType<typeof useMapPatrol>["patrol"]["data"],
  t: ReturnType<typeof useTranslation>["t"],
) {
  const visits = new Map(
    snapshot?.visits?.map((visit) => [visit.mapId, visit.at]),
  );

  const gaps = new Set<number>();
  const status = new Map<number, string>();

  for (const map of route) {
    const state = getMapStatus(map, presence, hero);
    const visit = visits.get(map.mapId);

    const age =
      snapshot && visit !== undefined
        ? Math.max(0, snapshot.at - visit)
        : undefined;

    const label = t(`events.atlas.${state}`);

    if (
      isCoverageGap(state) ||
      (snapshot?.visits &&
        (age === undefined || age >= patrolFreshMs(hero.patrolFreshMinutes)))
    )
      gaps.add(map.mapId);
    status.set(
      map.mapId,
      !snapshot?.visits
        ? label
        : label +
            " · " +
            (age === undefined
              ? t("events.atlas.noVisit")
              : t("events.atlas.visitAge", {
                  minutes: Math.floor(age / 60000),
                })),
    );
  }

  return { status, gaps };
}
