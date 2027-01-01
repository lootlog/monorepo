import { useEffect, useRef } from "react";
import { useGlobalStore } from "@/store/global.store";
import { EventDispatcher } from "@/lib/event-dispatcher";
import type { GameEventObserver } from "@/processors/game-event-observer";

export const useGameEventHandlers = (
  observers: readonly GameEventObserver[],
) => {
  const gameInitialized = useGlobalStore((s) => s.gameState.gameInitialized);
  const dispatcher = useRef<EventDispatcher | null>(null);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- registers the Margonem event dispatcher and its observers while mounted
  useEffect(() => {
    const registered = new EventDispatcher({ observers });
    registered.register();
    dispatcher.current = registered;

    return () => {
      registered.cleanup();
      dispatcher.current = null;
    };
  }, [observers]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- replays the initial Margonem events once the game is initialized
  useEffect(() => {
    if (gameInitialized) dispatcher.current?.handleInitialEvents();
  }, [gameInitialized]);
};
