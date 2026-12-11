import type { QueryClient } from "@tanstack/react-query";
import { useGlobalStore } from "@/store/global.store";
import { queryKeys } from "@/lib/query-keys";
import { readUnseenAirTagEnemies } from "@/features/air-tags/air-tag-unseen-enemies";
import { mapAirTags, mapGuilds, mapTimers } from "./mappers";
import { Emitter } from "./emitter";
import { setupSubscriptions } from "./subscriptions";
import { PublicOnlinePlayersController } from "./online-players-controller";
import type {
  ApiEventMap,
  ApiEventName,
  LootlogGameClientApi,
  PublicSocketState,
} from "@lootlog/game-client-api";

declare global {
  interface Window {
    lootlogGameClientApi?: LootlogGameClientApi;
  }
}

export function bootstrapPublicApi(queryClient: QueryClient): () => void {
  const emitter = new Emitter<ApiEventMap>();

  const onlinePlayersController = new PublicOnlinePlayersController({
    queryClient,
    publish: (event) => emitter.emit("online-players:changed", event),
  });

  const subscriptions = setupSubscriptions(
    queryClient,
    emitter,
    onlinePlayersController,
  );

  const api: LootlogGameClientApi = Object.freeze({
    apiVersion: 2 as const,

    get ready(): boolean {
      return useGlobalStore.getState().gameState.gameInitialized;
    },

    getGuilds() {
      const data = queryClient.getQueryData(queryKeys.guilds());

      return mapGuilds(data);
    },

    getTimers(options?: { world?: string }) {
      if (!options?.world) return undefined;

      const data = queryClient.getQueryData(queryKeys.timers(options.world));

      return mapTimers(data);
    },

    getOnlinePlayers(options: { guildId: string; world: string }) {
      return onlinePlayersController.getOnlinePlayers(options);
    },

    getSocketState(): PublicSocketState {
      const { connected, joined, joinedGuilds } =
        useGlobalStore.getState().socketState;

      return {
        connected,
        joined,
        joinedGuilds: [...joinedGuilds],
      };
    },

    getAirTags() {
      return mapAirTags(readUnseenAirTagEnemies(Date.now()).enemies);
    },

    subscribe<E extends ApiEventName>(
      eventName: E,
      listener: (payload: ApiEventMap[E]) => void,
    ): () => void {
      if (emitter.listenerCount(eventName) === 0) {
        subscriptions.activate(eventName);
      }

      const unsubscribeEmitter = emitter.on(eventName, listener);
      let active = true;

      return () => {
        if (!active) {
          return;
        }

        active = false;
        unsubscribeEmitter();

        if (emitter.listenerCount(eventName) === 0) {
          subscriptions.deactivate(eventName);
        }
      };
    },
  });

  Object.defineProperty(window, "lootlogGameClientApi", {
    value: api,
    writable: false,
    enumerable: true,
    configurable: true,
  });

  return () => {
    subscriptions.teardown();
    onlinePlayersController.teardown();
    emitter.clear();
    delete window.lootlogGameClientApi;
  };
}
