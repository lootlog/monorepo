import { useEffect } from "react";
import { useCurrentCharacterCatchingGuildIds } from "@/hooks/api/use-lootlog-characters-config";
import { getSocket } from "@/lib/socket";
import { useGameStore } from "@/store/game.store";
import { useGlobalStore } from "@/store/global.store";
import { npcPresenceReporter } from "./npc-presence-reporter";

export const useNpcPresenceReporter = (): void => {
  const connected = useGlobalStore((state) => state.socketState.connected);
  const joined = useGlobalStore((state) => state.socketState.joined);
  const world = useGameStore((state) => state.game?.world ?? null);
  const map = useGameStore((state) => state.game?.map.name ?? null);

  const characterId = useGameStore(
    (state) => state.game?.hero.characterId ?? null,
  );

  const organizationIds = useCurrentCharacterCatchingGuildIds();

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- configures the NPC presence reporter with the socket, map and character
  useEffect(() => {
    const socket = getSocket();

    npcPresenceReporter.configure({
      ready: connected && joined,
      world,
      map,
      characterId,
      organizationIds,
      send: (report) => socket.reportNpcPresence(report),
    });
  }, [characterId, connected, joined, map, organizationIds, world]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- shuts the NPC presence reporter down on unmount
  useEffect(() => () => npcPresenceReporter.shutdown(), []);
};
