import type { GatewayJoin } from "@/lib/gateway-client";
import { useEffect, useEffectEvent } from "react";
import type { MemberRefreshJobUpdated } from "@lootlog/protocol/realtime/organization-events";
import { useGateway } from "./use-gateway";

export const useRefreshJobUpdates = (
  guildId: string | undefined,
  onUpdate: (update: MemberRefreshJobUpdated) => void,
  onRejoin: () => void,
) => {
  const { socket } = useGateway();

  const handleUpdate = useEffectEvent((update: MemberRefreshJobUpdated) => {
    if (update.guildId === guildId) onUpdate(update);
  });

  const handleJoin = useEffectEvent((payload: GatewayJoin) => {
    if (
      payload.recover &&
      guildId !== undefined &&
      payload.guildIds.includes(guildId)
    )
      onRejoin();
  });

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- gateway socket listeners for member refresh job updates
  useEffect(() => {
    if (!guildId) return;
    socket.on("member-refresh.updated", handleUpdate);
    socket.on("join", handleJoin);

    return () => {
      socket.off("member-refresh.updated", handleUpdate);
      socket.off("join", handleJoin);
    };
  }, [guildId, socket]);
};
