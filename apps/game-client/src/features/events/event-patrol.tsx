import { PatrolCircuit } from "./patrol-circuit";
import type { EventMapResponseDto } from "@lootlog/client/main";
import { eventSpotId, sortByEventRoute } from "@lootlog/domain/event-route";
import { RouteControls } from "./route-controls";
import { usePatrolMarkers } from "./use-patrol-markers";
import { useEventRoute, useEventPreferences } from "./event-preferences";
import { isGuardLevelEligible } from "@lootlog/domain/event-hero-visibility";
import { useEffect, useEffectEvent, useState } from "react";
import { getFixedT } from "@/i18n/translation";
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
import { Button } from "@/components/ui/button";
import { supportsPatrol, type EventPin } from "./event-selection";

const t = getFixedT("events");

type Request = typeof PatrolRequest.Type;

type Snapshot = typeof PatrolSnapshot.Type;

type Props = {
  guildId: string;
  name: string;
  level: number;
  type: string;
  cycle: string;
  target?: EventPin;
  eligible?: boolean;
  writable?: boolean;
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

function useSpotVisibility({
  name,
  type,
  level,
  eligible: configured,
  spotOverrides,
  areas,
}: Props) {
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

  const catalog = runtime?.length
    ? null
    : areas?.find((area) => area.mapId === mapId)?.catalog;

  const overrides = spotOverrides ?? catalog ?? null;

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

  const overrideStatus = !spotOverrides
    ? null
    : !valid
      ? ("invalidPoints" as const)
      : !spots.length
        ? ("excludedPoints" as const)
        : ("customPoints" as const);

  const visible = useGameStore(
    spotVisibility(spots, type, mapId, ready && eligible),
  );

  return {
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
  { cycle, guildId, name, type, level, target, areas, freshness }: Props,
  mapId: number,
  world: string,
) {
  const { socket, connected, joined } = useSocket();
  const [share, setShare] = useState(false);

  const queryClient = useQueryClient();
  const end = Date.parse(cycle);

  const enabled = Boolean(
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

  const queryKey = [`/guilds/${guildId}/events/patrol`, scope, type, enabled];

  const send = (
    action: Request["action"],
    points: number[] = [],
    required?: number[],
  ) => {
    if (!enabled || !socket || !supportsPatrol(type))
      throw new Error("Patrol unavailable");

    return socket.request(
      "event.patrol",
      {
        ...scope,
        npcType: type,
        action,
        points,
        ...(required && { required }),
        ...(action === "snapshot" &&
          share &&
          target &&
          socket.sharesPresenceWith(guildId) &&
          currentPosition(
            queryClient.getQueryState<Snapshot>(queryKey),
            mapId,
            world,
          )),
      },
      5000,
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
      share && query.state.data?.demandUntil ? 1200 : 15000,
    gcTime: 0,
    staleTime: 0,
  });

  const mutation = useMutation({
    mutationFn: async ({
      action,
      points,
      required,
    }: {
      action: Request["action"];
      points?: number[];
      required?: number[];
    }) => ({ result: await send(action, points, required), key: queryKey }),
    onSuccess: ({ result, key }) =>
      queryClient.setQueryData<Snapshot>(key, (old) =>
        newerSnapshot(old, result),
      ),
  });

  return { status, mutation, enabled, end, share, setShare };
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

function usePatrol(props: Props) {
  const { name, type } = props;
  const { data: session } = useSession();

  const {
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

  const { status, mutation, enabled, end, share, setShare } = usePatrolChannel(
    props,
    mapId,
    world,
  );

  const now = useNow(15000, enabled);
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
  const running = runners.some((record) => record.userId === mine);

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
    Boolean(enabled && status.isSuccess && eligible && type !== "EVENT_HERO"),
    mapId,
    spots,
    checked,
  );

  const needsObservation = shouldObserve();

  function shouldObserve() {
    return Boolean(
      current &&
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

export function EventPatrol(props: Props) {
  const { name, type } = props;

  const route = useEventRoute(
    props.guildId,
    props.target?.heroId ?? name,
    props.target?.eventId,
  );

  const mapId = useGameStore((state) => state.game?.map.id ?? 0);
  const { values } = useEventPreferences();
  const areas = props.areas;

  const {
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
  } = usePatrol(props);

  if (!enabled) return <div>{t("offline")}</div>;

  if (status.isError || mutation.isError)
    return (
      <div>
        {t("share")}{" "}
        <Button
          size="xs"
          onClick={() => {
            mutation.reset();
            void status.refetch();
          }}
        >
          {t("retry")}
        </Button>
      </div>
    );

  if (!current) return <div>{t("loading")}</div>;

  function progress() {
    const complete = current?.records.find((item) => item.kind === "complete");

    const ordered = sortByEventRoute(
      spots,
      route.points[mapId] ?? [],
      ([x, y]) => eventSpotId(x, y),
    );

    const ids = ordered.map(([x, y]) => eventSpotId(x, y));

    const relevant = spots
      .map(([x, y]) => checked.get(eventSpotId(x, y)))
      .filter((item) => item !== undefined);

    return (
      <>
        <div>
          {full
            ? t("mapCheck")
            : spots.length
              ? t("spots", { seen: relevant.length, total: spots.length })
              : type === "EVENT_HERO"
                ? t("unconfirmed")
                : !overrideStatus && t("noPoints")}
        </div>
        {overrideStatus && type !== "EVENT_HERO" && (
          <div>{t(overrideStatus)}</div>
        )}
        {complete && current && spots.length > 0 && (
          <div>
            {t("lastFull", {
              minutes: Math.floor((current.at - complete.at) / 60000),
            })}
          </div>
        )}
        {values.showSpots && spots.length > 0 && type !== "EVENT_HERO" && (
          <details>
            <summary>
              {t("myChecks", {
                count: relevant.filter((item) => item.userId === mine).length,
              })}
            </summary>
            {ordered.map(([x, y]) => (
              <div key={eventSpotId(x, y)}>
                {x}, {y} ·{" "}
                {checked.get(eventSpotId(x, y))?.name ?? t("unconfirmed")}
                {values.editRoute && (
                  <RouteControls
                    label={x + "," + y}
                    id={eventSpotId(x, y)}
                    ids={ids}
                    save={(order) => route.savePoints(mapId, order)}
                  />
                )}
              </div>
            ))}
          </details>
        )}
      </>
    );
  }

  return (
    <div className="ll:space-y-1 ll:border-t ll:border-border ll:pt-1">
      <strong>
        {name} · {mapName}
      </strong>
      {visit && (
        <div>
          {t("lastVisit", {
            name: visit.name,
            minutes: Math.floor((current.at - visit.at) / 60000),
          })}
        </div>
      )}
      {values.showProgress && progress()}
      {areas && (
        <PatrolCircuit
          areas={areas}
          current={current}
          guildId={props.guildId}
          target={props.target}
          name={name}
        />
      )}
      {props.target && running && (
        <label className="ll:flex ll:gap-1">
          <input
            type="checkbox"
            checked={share}
            onChange={(event) => setShare(event.currentTarget.checked)}
          />
          {t("liveShare")}
        </label>
      )}
      {manual && (
        <div>
          {t("checked")} · {manual.name}
        </div>
      )}
      {runners.length > 0 && (
        <div>
          {t("runningList", {
            names: runners.map((item) => item.name).join(", "),
          })}
        </div>
      )}
      <div className="ll:flex ll:flex-wrap ll:gap-1">
        <Button
          size="xs"
          variant="outline"
          disabled={mutation.isPending || (!editable && !running)}
          onClick={() => {
            setShare(false);
            mutation.mutate({ action: running ? "stop" : "run" });
          }}
        >
          {t(running ? "stop" : "running")}
        </Button>
        <Button
          size="xs"
          variant="outline"
          disabled={mutation.isPending || !editable}
          onClick={() => mutation.mutate({ action: "manual" })}
        >
          {t("check")}
        </Button>
      </div>
      <small className="ll:text-muted-foreground">
        {t("patrolTime", { minutes: props.freshness ?? 5 })}
      </small>
    </div>
  );
}
