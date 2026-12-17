import { useSocket } from "@/contexts/socket-context";
import { useGuildMembersSummary } from "@/hooks/api/guild-members-summary-query";
import { useGameStore } from "@/store/game.store";
import { mapGuildMembersByUserId } from "@/lib/api/generated-helpers";
import { getPlayersPresenceSource } from "@/lib/players-presence-source";
import type { AppSocket } from "@/lib/socket";
import {
  type GuildMembersByUserId,
  useOnlineCharacterOwnersStore,
} from "@/store/online-character-owners.store";
import { useSettingsStore } from "@/store/settings.store";
import { useSelectedLootlogGuildId } from "@/hooks/use-selected-lootlog-guild";
import { useEffect, useRef } from "react";
import { useShiftCatchingGuildsGuildId } from "./use-shift-catching-guilds-guild-id";

function getCurrentWorld(): string | undefined {
  return useGameStore.getState().game?.world;
}

const OWNERS_FRESH_MS = 30_000;

type OwnersHydration = {
  guildId: string;
  loadedAt: number | null;
  pending: boolean;
  socket: NonNullable<ReturnType<typeof useSocket>["socket"]>;
  world: string;
};

function needsOwnersRequest(hydration: OwnersHydration | null): boolean {
  if (hydration?.pending) return false;

  const loadedAt = hydration?.loadedAt ?? null;

  return (
    loadedAt === null ||
    Date.now() - loadedAt >= OWNERS_FRESH_MS ||
    useOnlineCharacterOwnersStore.getState().status !== "success"
  );
}

function hydrateOnlineCharacterOwners({
  guildId,
  guildMembersByUserIdRef,
  onSettled,
  requestIdRef,
  socket,
  world,
}: {
  guildId: string;
  guildMembersByUserIdRef: { current: GuildMembersByUserId };
  onSettled: (loaded: boolean) => void;
  requestIdRef: { current: number };
  socket: AppSocket;
  world: string;
}): void {
  const currentRequestId = ++requestIdRef.current;
  useOnlineCharacterOwnersStore.getState().setLoading();

  const source = getPlayersPresenceSource(socket, guildId, world);
  const snapshot = source.getSnapshot();

  const fresh =
    snapshot.isCurrent &&
    source.loadedAt !== null &&
    Date.now() - source.loadedAt < OWNERS_FRESH_MS;

  const request = fresh ? Promise.resolve(snapshot) : source.refresh();
  void request
    .then((response) => {
      if (requestIdRef.current !== currentRequestId) return;

      if (response.error) {
        useOnlineCharacterOwnersStore.getState().setError();
        onSettled(false);

        return;
      }

      if (response.accessState === "forbidden") {
        useOnlineCharacterOwnersStore.getState().setForbidden();
        onSettled(false);

        return;
      }

      useOnlineCharacterOwnersStore
        .getState()
        .setPresenceResponse(
          response.onlinePlayers,
          guildMembersByUserIdRef.current,
        );
      onSettled(true);
    })
    .catch(() => {
      if (requestIdRef.current === currentRequestId) {
        useOnlineCharacterOwnersStore.getState().setError();
        onSettled(false);
      }
    });
}

export function useOnlineCharacterOwners(): void {
  const selectedGuildId = useSelectedLootlogGuildId();
  const shiftGuildId = useShiftCatchingGuildsGuildId();
  const active = shiftGuildId !== null;

  const selectedWorldSetting = useSettingsStore((state) =>
    shiftGuildId === null ? undefined : state.worldByGuildId[shiftGuildId],
  );

  const selectedWorld = active
    ? (selectedWorldSetting ?? getCurrentWorld())
    : undefined;

  const { connected, joined, socket } = useSocket();

  const { data: guildMembersByUserId } = useGuildMembersSummary(
    { guildId: selectedGuildId ?? "" },
    {
      query: {
        enabled: active,
        select: mapGuildMembersByUserId,
      },
    },
  );

  const guildMembersByUserIdRef = useRef(guildMembersByUserId);
  const requestIdRef = useRef(0);
  const hydrationRef = useRef<OwnersHydration | null>(null);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- publishes guild members to the owners store and keeps them for presence callbacks
  useEffect(() => {
    guildMembersByUserIdRef.current = guildMembersByUserId;

    if (!active) return;
    useOnlineCharacterOwnersStore
      .getState()
      .setGuildMembers(guildMembersByUserId);
  }, [active, guildMembersByUserId]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- requests the online character owners over the socket when the scope changes
  useEffect(() => {
    const cached = hydrationRef.current;

    const cacheUsable =
      cached !== null &&
      joined &&
      connected &&
      cached.socket === socket &&
      cached.guildId === selectedGuildId &&
      (!active || cached.world === selectedWorld);

    if (!cacheUsable) {
      requestIdRef.current += 1;
      hydrationRef.current = null;
      useOnlineCharacterOwnersStore.getState().clearOwners();
    }

    if (!joined || !connected || !shiftGuildId || !socket || !selectedWorld) {
      return;
    }

    const current = hydrationRef.current;

    if (!needsOwnersRequest(current)) return;

    const hydration: OwnersHydration = current ?? {
      guildId: shiftGuildId,
      loadedAt: null,
      pending: false,
      socket,
      world: selectedWorld,
    };

    hydration.pending = true;
    hydrationRef.current = hydration;
    hydrateOnlineCharacterOwners({
      guildId: shiftGuildId,
      guildMembersByUserIdRef,
      onSettled: (loaded) => {
        hydration.pending = false;
        hydration.loadedAt = loaded ? Date.now() : null;
      },
      requestIdRef,
      socket,
      world: selectedWorld,
    });
  }, [
    connected,
    active,
    joined,
    selectedGuildId,
    shiftGuildId,
    selectedWorld,
    socket,
  ]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- invalidates in-flight owner requests on unmount
  useEffect(
    () => () => {
      requestIdRef.current += 1;
      hydrationRef.current = null;
    },
    [],
  );

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- players presence subscription that updates the owners store
  useEffect(() => {
    if (!shiftGuildId || !socket || !connected || !joined || !selectedWorld)
      return;

    const source = getPlayersPresenceSource(
      socket,
      shiftGuildId,
      selectedWorld,
    );

    return source.subscribeChanges((presence) => {
      const store = useOnlineCharacterOwnersStore.getState();

      if (!presence) {
        const snapshot = source.getSnapshot();

        if (snapshot.accessState === "forbidden") store.setForbidden();
        else if (
          snapshot.hasLoaded &&
          !snapshot.refreshing &&
          !snapshot.error
        ) {
          store.setPresenceResponse(
            snapshot.onlinePlayers,
            guildMembersByUserIdRef.current,
          );
        }

        return;
      }

      if (presence.status === "offline") store.removePresence(presence);
      else store.upsertPresence(presence, guildMembersByUserIdRef.current);
    }, false);
  }, [shiftGuildId, connected, joined, socket, selectedWorld]);
}
