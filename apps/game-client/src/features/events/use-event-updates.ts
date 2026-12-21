import { useEffect, useEffectEvent } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import {
  getListEventMapsQueryKey,
  getListEventHeroTimersQueryKey,
  type EventMapsResponseDto,
} from "@lootlog/client/main";
import { useSocket } from "@/contexts/socket-context";
import { useReconnectCatchUp } from "@/hooks/use-reconnect-catch-up";
import type { EventTargetRef } from "./event-selection";

export const mapsForTarget = (
  hero: EventMapsResponseDto["heroNpcs"][number],
) => [...hero.locations.flatMap((group) => group.maps), ...hero.maps];

export const refreshEvent = (
  queryClient: QueryClient,
  targetRef: EventTargetRef,
  timers = true,
) => {
  const keys = [getListEventMapsQueryKey(targetRef)];

  const reads = timers
    ? [...keys, getListEventHeroTimersQueryKey(targetRef)]
    : keys;

  return Promise.all(
    reads.map(async (queryKey) => {
      await queryClient.cancelQueries({ queryKey });
      await queryClient.invalidateQueries({ queryKey });
    }),
  );
};

type Update = { guildId: string; eventId: string; reason?: string };

export function useEventUpdates(active: readonly EventTargetRef[]) {
  const { socket, connected, joined } = useSocket();
  const queryClient = useQueryClient();

  const listening = active.length > 0;

  const refresh = useEffectEvent(async (update: Update, timers: boolean) => {
    const targetRef = active.find(
      (item) =>
        item.guildId === update.guildId && item.eventId === update.eventId,
    );

    if (targetRef) await refreshEvent(queryClient, targetRef, timers);
  });

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- one subscription per open collection of event windows
  useEffect(() => {
    if (!listening || !socket || !connected || !joined) return;
    const pending = new Map<string, { update: Update; timers: boolean }>();
    let flush: ReturnType<typeof setTimeout> | undefined;

    const queue = (update: Update, timers: boolean) => {
      if (update.reason === "presence") return;
      const key = update.guildId + ":" + update.eventId;
      pending.set(key, {
        update,
        timers: timers || Boolean(pending.get(key)?.timers),
      });

      if (!flush)
        flush = setTimeout(() => {
          flush = undefined;

          for (const entry of pending.values())
            void refresh(entry.update, entry.timers);
          pending.clear();
        }, 180);
    };

    const maps = (data: Update) => queue(data, false);
    const windows = (data: Update) => queue(data, true);
    socket.on("event.map-status-updated", maps);
    socket.on("event.hero-killed", windows);
    socket.on("event.respawn-window-opened", windows);
    socket.on("event.respawn-window-closed", windows);

    return () => {
      clearTimeout(flush);
      socket.off("event.map-status-updated", maps);
      socket.off("event.hero-killed", windows);
      socket.off("event.respawn-window-opened", windows);
      socket.off("event.respawn-window-closed", windows);
    };
  }, [socket, connected, joined, listening]);
  useReconnectCatchUp(() => {
    const events = new Map(
      active.map((targetRef) => [
        targetRef.guildId + ":" + targetRef.eventId,
        targetRef,
      ]),
    );

    for (const targetRef of events.values())
      void refreshEvent(queryClient, targetRef);
  });

  return connected && joined;
}
