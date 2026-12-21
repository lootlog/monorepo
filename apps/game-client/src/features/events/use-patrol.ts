import { exchangePatrol, useRunnerSwitch } from "./patrol-runner";
import type { EventMapResponseDto } from "@lootlog/client/main";
import { eventSpotId } from "@lootlog/domain/event-route";
import { usePatrolMarkers } from "./use-patrol-markers";
import { isGuardLevelEligible } from "@lootlog/domain/event-hero-visibility";
import { useEffect, useEffectEvent, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  EVENT_PATROL_FRESH_MS,
  patrolFreshMs,
  type PatrolRequest,
  type PatrolSnapshot,
} from "@lootlog/protocol/realtime";
import { useSession } from "@/hooks/auth/use-session";
import { useSocket } from "@/contexts/socket-context";
import { useNow } from "@/hooks/ui/use-now";
import { useObservedWorldMap } from "@/processors/world-map-processor";
import { useGameStore } from "@/store/game.store";
import { useNpcsStore } from "@/store/npcs.store";
import { isNpcInSight } from "@/utils/game/hero-sight";
import { supportsPatrol, type EventTargetRef } from "./event-selection";

type Request = typeof PatrolRequest.Type;

type Snapshot = typeof PatrolSnapshot.Type;

export type PatrolProps = {
  guildId: string;
  name: string;
  level: number;
  type: string;
  cycle: string;
  target?: EventTargetRef;
  eligible?: boolean;
  writable?: boolean;
  readable?: boolean;
  spotOverrides?: EventMapResponseDto["spotOverrides"];
  areas?:
    | { mapId: number; mapName: string; catalog?: number[][] }[]
    | undefined;
  freshness?: number | undefined;
};

const emptySpots: readonly number[] = [];

function spotVisibility(
  spots: readonly [number, number][],
  type: string,
  mapId: number,
  enabled: boolean,
) {
  if (!enabled || !spots.length || type === "EVENT_HERO")
    return () => emptySpots;
  let previousX: number | undefined;
  let previousY: number | undefined;
  let previousSight: number | undefined;
  let visible: readonly number[] = emptySpots;

  return ({ game }: ReturnType<typeof useGameStore.getState>) => {
    if (!game || game.hero.stasis || game.map.id !== mapId) return emptySpots;
    const { hero, map } = game;

    if (
      previousX === hero.x &&
      previousY === hero.y &&
      previousSight === map.visibility
    )
      return visible;
    previousX = hero.x;
    previousY = hero.y;
    previousSight = map.visibility;
    const next: number[] = [];

    for (const [x, y] of spots) {
      if (isNpcInSight(type, { x, y }, hero, map.visibility, 0))
        next.push(eventSpotId(x, y));
    }

    if (
      next.length !== visible.length ||
      next.some((point, index) => visible[index] !== point)
    )
      visible = next;

    return visible;
  };
}

function getOverrideStatus(
  overrides: PatrolProps["spotOverrides"],
  valid: boolean | undefined,
  count: number,
) {
  if (!overrides) return null;

  if (!valid) return "invalidPoints" as const;

  return count > 0 ? ("customPoints" as const) : ("excludedPoints" as const);
}

function patrolArea(
  areas: PatrolProps["areas"],
  mapId: number,
  readable: boolean | undefined,
) {
  const area = areas?.find((item) => item.mapId === mapId);

  return {
    onRoute: readable !== false && (!areas?.length || !!area),
    catalog: area?.catalog,
  };
}

function useSpotVisibility({
  name,
  type,
  level,
  eligible: configured,
  spotOverrides,
  areas,
  readable,
}: PatrolProps) {
  const dropDestroyLevel = useGameStore(
    (state) => state.game?.hero.dropDestroyLevel,
  );

  const characterLevel = useGameStore((state) => state.game?.hero.level ?? 0);

  const eligible =
    configured ??
    isGuardLevelEligible(
      { npcLvl: level, npcType: type },
      characterLevel,
      dropDestroyLevel,
    );

  const mapId = useGameStore((state) => state.game?.map.id ?? 0);
  const mapName = useGameStore((state) => state.game?.map.name);
  const world = useGameStore((state) => state.game?.world ?? "");
  const afk = useGameStore((state) => state.game?.hero.stasis);
  const ready = useNpcsStore((state) => state.status === "ready");
  const map = useObservedWorldMap((state) => state.map);

  const geometry = map?.mapId === mapId ? map : null;

  const runtime = geometry?.spawns.find(
    (item) =>
      item.name === name &&
      item.kind === type &&
      (!level || item.lvl === level),
  )?.pos;

  const { onRoute, catalog } = patrolArea(areas, mapId, readable);

  const overrides =
    spotOverrides ?? (runtime?.length ? null : (catalog ?? null));

  const valid = overrides?.every((point): point is [number, number] => {
    const [x, y] = point;

    return (
      point.length === 2 &&
      x !== undefined &&
      y !== undefined &&
      x >= 0 &&
      y >= 0 &&
      x < (geometry?.width ?? 1024) &&
      y < (geometry?.height ?? 1024)
    );
  });

  const spots = overrides === null ? (runtime ?? []) : valid ? overrides : [];

  const overrideStatus = getOverrideStatus(spotOverrides, valid, spots.length);

  const visible = useGameStore(
    spotVisibility(spots, type, mapId, ready && eligible && onRoute),
  );

  return {
    onRoute,
    mapId,
    world,
    mapName,
    ready,
    afk,
    spots,
    visible,
    eligible,
    overrideStatus,
  };
}

function newerSnapshot(current: Snapshot | undefined, incoming: Snapshot) {
  return current && current.at > incoming.at ? current : incoming;
}

function usePatrolChannel(
  {
    cycle,
    guildId,
    name,
    type,
    level,
    target,
    areas,
    freshness,
    readable,
  }: PatrolProps,
  mapId: number,
  world: string,
  onRoute: boolean,
) {
  const { socket, connected, joined } = useSocket();
  const [share, setShare] = useState(false);

  const queryClient = useQueryClient();
  const end = Date.parse(cycle);

  const enabled = Boolean(
    readable !== false &&
    connected &&
    joined &&
    socket?.eventPatrol &&
    supportsPatrol(type) &&
    world &&
    mapId &&
    end > 0 &&
    name.length <= 160,
  );

  const scope = {
    organizationId: guildId,
    world,
    mapId,
    npcName: name,
    npcLevel: level,
    cycle: end,
    freshMinutes: freshness ?? 5,
    ...(areas && areas.length <= 128 && { route: areas.map((a) => a.mapId) }),
    ...(target && {
      target: { eventId: target.eventId, heroId: target.heroId },
    }),
  };

  const now = useNow(15000, enabled);

  const { switching, other } = useRunnerSwitch({ ...scope, npcType: type });

  const queryKey = [
    `/guilds/${guildId}/events/patrol`,
    onRoute ? scope : { ...scope, mapId: 0 },
    type,
    enabled,
  ];

  const send = (
    action: Request["action"],
    points: number[] = [],
    required?: number[],
  ) => {
    if (!enabled || !socket || !supportsPatrol(type))
      throw new Error("Patrol unavailable");

    return exchangePatrol(
      socket,
      {
        ...scope,
        npcType: type,
        action,
        points,
        ...(required && { required }),
        ...(action === "snapshot" &&
          onRoute &&
          share &&
          target &&
          socket.sharesPresenceWith(guildId) &&
          currentPosition(
            queryClient.getQueryState<Snapshot>(queryKey),
            mapId,
            world,
          )),
      },
      queryKey,
      queryClient,
    );
  };

  const status = useQuery({
    queryKey,
    enabled,
    queryFn: async () => {
      const result = await send("snapshot");

      return newerSnapshot(
        queryClient.getQueryData<Snapshot>(queryKey),
        result,
      );
    },
    retry: false,
    refetchInterval: (query) =>
      onRoute && share && query.state.data?.demandUntil ? 1200 : 15000,
    gcTime: 0,
    staleTime: 0,
  });

  const mutation = useMutation({
    mutationKey: queryKey,
    gcTime: 0,
    mutationFn: async ({
      action,
      points,
      required,
    }: {
      action: Request["action"];
      points?: number[];
      required?: number[];
    }) => ({ result: await send(action, points, required), key: queryKey }),
    onSuccess: ({ result, key }) => {
      if (queryClient.getQueryState(key))
        queryClient.setQueryData<Snapshot>(key, (old) =>
          newerSnapshot(old, result),
        );
    },
  });

  return {
    status,
    mutation,
    enabled,
    end,
    share,
    setShare,
    switching,
    other,
    now,
  };
}

function currentPosition(
  state: { data: Snapshot | undefined; dataUpdatedAt: number } | undefined,
  mapId: number,
  world: string,
) {
  const demand = state?.data?.demandUntil;

  if (
    document.hidden ||
    !state?.data ||
    !demand ||
    Date.now() - state.dataUpdatedAt >= demand - state.data.at
  )
    return {};
  const game = useGameStore.getState().game;

  if (
    !game ||
    game.hero.stasis ||
    game.map.id !== mapId ||
    game.world !== world
  )
    return {};

  return { position: { x: game.hero.x, y: game.hero.y } };
}

export function usePatrol(props: PatrolProps) {
  const { name, type } = props;
  const { data: session } = useSession();

  const {
    onRoute,
    mapId,
    world,
    mapName,
    ready,
    afk,
    spots,
    visible,
    eligible,
    overrideStatus,
  } = useSpotVisibility(props);

  const {
    status,
    mutation,
    enabled,
    end,
    share,
    setShare,
    switching,
    other,
    now,
  } = usePatrolChannel(props, mapId, world, onRoute);

  const current = status.data;
  const freshMs = patrolFreshMs(props.freshness);

  const records =
    current?.records.filter(
      (record) =>
        current.at - record.at <
        (record.kind === "runner" ? EVENT_PATROL_FRESH_MS : freshMs),
    ) ?? [];

  const mine = session?.user.id;
  const runners = records.filter((record) => record.kind === "runner");
  const running = runners.some((record) => record.owned === true);

  const checked = new Map(
    records
      .filter((item) => item.kind === "point")
      .map((record) => [record.point, record]),
  );

  const full = records.find((item) => item.kind === "map");
  const manual = records.find((item) => item.kind === "manual");
  const visit = current?.records.find((item) => item.kind === "visit");

  const points = visible.filter((point) => !checked.has(point));

  const editable = props.writable !== false && !afk && ready;
  usePatrolMarkers(
    Boolean(
      onRoute &&
      enabled &&
      status.isSuccess &&
      eligible &&
      type !== "EVENT_HERO",
    ),
    mapId,
    spots,
    checked,
  );

  const needsObservation = shouldObserve();

  function shouldObserve() {
    return Boolean(
      current &&
      onRoute &&
      editable &&
      enabled &&
      !status.isError &&
      !mutation.isPending &&
      !mutation.isError &&
      (!visit ||
        current.at - visit.at >= freshMs ||
        (eligible && (type === "EVENT_HERO" ? !full : points.length))),
    );
  }

  const report = useEffectEvent(() => {
    if (!document.hidden && needsObservation)
      mutation.mutate({
        action:
          eligible && (type === "EVENT_HERO" || points.length)
            ? "observe"
            : "visit",
        points,
        required:
          points.length && type !== "EVENT_HERO"
            ? spots.map(([x, y]) => eventSpotId(x, y))
            : undefined,
      });
  });

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- publish new visible spots to the gateway in batches
  useEffect(() => {
    if (!needsObservation) return;
    const pending = setTimeout(report, 200);

    return () => clearTimeout(pending);
  }, [needsObservation, mapId, world, name, end, now]);

  return {
    onRoute,
    mapId,
    other,
    actionDisabled: switching || mutation.isPending || (!editable && !running),
    mapName,
    overrideStatus,
    spots,
    status,
    mutation,
    enabled,
    current,
    mine,
    runners,
    running,
    share,
    setShare,
    checked,
    full,
    manual,
    visit,
    editable,
  };
}
