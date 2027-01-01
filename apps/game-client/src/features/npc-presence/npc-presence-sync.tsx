import { useEffect } from "react";
import { getSocket } from "@/lib/socket";
import { useGameStore } from "@/store/game.store";
import { useGlobalStore } from "@/store/global.store";
import { npcPresenceReporter } from "./npc-presence-reporter";

export const NpcPresenceSync = ({
  organizationIds,
}: {
  organizationIds: readonly string[] | undefined;
}) => {
  const connected = useGlobalStore((state) => state.socketState.connected);
  const joined = useGlobalStore((state) => state.socketState.joined);
  const world = useGameStore((state) => state.game?.world ?? null);

  const map = useGameStore((state) =>
    connected && joined ? (state.game?.map.name ?? null) : null,
  );

  const characterId = useGameStore(
    (state) => state.game?.hero.characterId ?? null,
  );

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

  return null;
};
