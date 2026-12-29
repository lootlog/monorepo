import { groupByToMap } from "@/lib/group-by-to-map";
import { Option, Schema } from "effect";
import type { Query, QueryClient } from "@tanstack/react-query";
import { useGlobalStore } from "@/store/global.store";
import { airTagReceiveController } from "@/features/air-tags/air-tag-receive-controller";
import { getAirTagMemberSources } from "@/features/air-tags/air-tag-unseen-enemies";
import type { Emitter } from "./emitter";
import { mapGuilds, mapTimers } from "./mappers";
import { queryKeys } from "@/lib/query-keys";
import type { ApiEventMap, ApiEventName } from "@lootlog/game-client-api";
import type { PublicOnlinePlayersController } from "./online-players-controller";

type Unsubscribe = () => void;

export type PublicApiSubscriptionController = {
  activate: (eventName: ApiEventName) => void;
  deactivate: (eventName: ApiEventName) => void;
  teardown: () => void;
};

const decodeQueryWorld = Schema.decodeUnknownOption(
  Schema.Struct({ world: Schema.optional(Schema.String) }),
);

function getQueryWorld(query: Query): string | undefined {
  const params = decodeQueryWorld(query.queryKey[1]);

  return Option.isSome(params) ? params.value.world : undefined;
}

function watchAirTagsHoldingMemberPresence(emit: () => void): Unsubscribe {
  let held: ReturnType<typeof getAirTagMemberSources> = [];
  let releases: Unsubscribe[] = [];

  const hold = () => {
    const sources = airTagReceiveController.hasTargets()
      ? getAirTagMemberSources()
      : [];

    if (
      sources.length === held.length &&
      sources.every((source, index) => source === held[index])
    )
      return;

    for (const release of releases) release();
    held = sources;
    releases = sources.map((source) => source.subscribeChanges(emit));
  };

  const unsubscribe = airTagReceiveController.subscribe(() => {
    hold();
    emit();
  });

  hold();

  return () => {
    unsubscribe();

    for (const release of releases) release();
    held = [];
    releases = [];
  };
}

export function setupSubscriptions(
  queryClient: QueryClient,
  emitter: Emitter<ApiEventMap>,
  onlinePlayersController: PublicOnlinePlayersController,
): PublicApiSubscriptionController {
  const activeEvents = new Set<ApiEventName>();
  let lastGuildsJson = "";
  const lastTimersJson = new Map<string, Map<string, string>>();
  let unsubscribeQueryCache: Unsubscribe | null = null;
  let unsubscribeSocket: Unsubscribe | null = null;
  let unsubscribeReady: Unsubscribe | null = null;
  let unsubscribeAirTags: Unsubscribe | null = null;

  const diffWorldTimers = (query: Query, emit: boolean) => {
    const world = getQueryWorld(query);

    if (!world) {
      return;
    }

    const mapped = mapTimers(queryClient.getQueryData(queryKeys.timers(world)));

    if (!mapped) {
      return;
    }

    let worldCache = lastTimersJson.get(world);

    if (!worldCache) {
      worldCache = new Map();
      lastTimersJson.set(world, worldCache);
    }

    const grouped = groupByToMap(mapped, (timer) => timer.guildId);

    for (const [guildId, timers] of grouped) {
      const json = JSON.stringify(timers);

      if (json !== worldCache.get(guildId)) {
        worldCache.set(guildId, json);

        if (emit) emitter.emit("timers:changed", { world, guildId, timers });
      }
    }

    for (const guildId of worldCache.keys()) {
      if (!grouped.has(guildId)) {
        worldCache.delete(guildId);

        if (emit)
          emitter.emit("timers:changed", { world, guildId, timers: [] });
      }
    }
  };

  const initializeQuerySnapshot = (eventName: ApiEventName) => {
    if (eventName === "guilds:changed") {
      const guilds = queryClient.getQueryData(queryKeys.guilds());

      lastGuildsJson = JSON.stringify(mapGuilds(guilds));

      return;
    }

    if (eventName === "timers:changed") {
      lastTimersJson.clear();

      for (const query of queryClient
        .getQueryCache()
        .findAll({ queryKey: queryKeys.allTimers() })) {
        diffWorldTimers(query, false);
      }
    }
  };

  const handleQueryCacheEvent = (event: {
    type: string;
    query: Query;
    action?: { type?: string };
  }) => {
    const key = event.query.queryKey;

    if (event.type === "removed") {
      if (
        activeEvents.has("timers:changed") &&
        key[0] === queryKeys.timers()[0]
      ) {
        const world = getQueryWorld(event.query);

        if (world) {
          lastTimersJson.delete(world);
        }
      }

      return;
    }

    if (event.type !== "updated" || event.action?.type !== "success") {
      return;
    }

    if (
      activeEvents.has("guilds:changed") &&
      key[0] === queryKeys.guilds()[0]
    ) {
      const mapped = mapGuilds(queryClient.getQueryData(queryKeys.guilds()));
      const json = JSON.stringify(mapped);

      if (json !== lastGuildsJson) {
        lastGuildsJson = json;
        emitter.emit("guilds:changed", mapped);
      }
    }

    if (
      activeEvents.has("timers:changed") &&
      key[0] === queryKeys.timers()[0]
    ) {
      diffWorldTimers(event.query, true);
    }
  };

  const ensureQuerySubscription = () => {
    if (!unsubscribeQueryCache) {
      unsubscribeQueryCache = queryClient
        .getQueryCache()
        .subscribe(handleQueryCacheEvent);
    }
  };

  const releaseQuerySubscriptionIfIdle = () => {
    if (
      activeEvents.has("guilds:changed") ||
      activeEvents.has("timers:changed")
    ) {
      return;
    }

    unsubscribeQueryCache?.();
    unsubscribeQueryCache = null;
  };

  return {
    activate(eventName) {
      if (activeEvents.has(eventName)) {
        return;
      }

      activeEvents.add(eventName);

      if (eventName === "guilds:changed" || eventName === "timers:changed") {
        initializeQuerySnapshot(eventName);
        ensureQuerySubscription();

        return;
      }

      if (eventName === "socket:state-changed") {
        unsubscribeSocket = useGlobalStore.subscribe((state, prevState) => {
          const previousSocketState = prevState.socketState;
          const socketState = state.socketState;

          if (
            previousSocketState.connected !== socketState.connected ||
            previousSocketState.joined !== socketState.joined ||
            previousSocketState.joinedGuilds !== socketState.joinedGuilds
          ) {
            emitter.emit("socket:state-changed", {
              connected: socketState.connected,
              joined: socketState.joined,
              joinedGuilds: [...socketState.joinedGuilds],
            });
          }
        });

        return;
      }

      if (eventName === "online-players:changed") {
        onlinePlayersController.activate();

        return;
      }

      if (eventName === "air-tags:changed") {
        unsubscribeAirTags = watchAirTagsHoldingMemberPresence(() =>
          emitter.emit("air-tags:changed", undefined),
        );

        return;
      }

      unsubscribeReady = useGlobalStore.subscribe((state, prevState) => {
        if (
          !prevState.gameState.gameInitialized &&
          state.gameState.gameInitialized
        ) {
          emitter.emit("ready", undefined);
        }
      });
    },

    deactivate(eventName) {
      if (!activeEvents.delete(eventName)) {
        return;
      }

      if (eventName === "guilds:changed") {
        lastGuildsJson = "";
        releaseQuerySubscriptionIfIdle();

        return;
      }

      if (eventName === "timers:changed") {
        lastTimersJson.clear();
        releaseQuerySubscriptionIfIdle();

        return;
      }

      if (eventName === "socket:state-changed") {
        unsubscribeSocket?.();
        unsubscribeSocket = null;

        return;
      }

      if (eventName === "online-players:changed") {
        onlinePlayersController.deactivate();

        return;
      }

      if (eventName === "air-tags:changed") {
        unsubscribeAirTags?.();
        unsubscribeAirTags = null;

        return;
      }

      unsubscribeReady?.();
      unsubscribeReady = null;
    },

    teardown() {
      activeEvents.clear();
      unsubscribeQueryCache?.();
      unsubscribeSocket?.();
      unsubscribeReady?.();
      unsubscribeAirTags?.();
      onlinePlayersController.deactivate();
      unsubscribeQueryCache = null;
      unsubscribeSocket = null;
      unsubscribeReady = null;
      unsubscribeAirTags = null;
      lastGuildsJson = "";
      lastTimersJson.clear();
    },
  };
}
