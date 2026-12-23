import { useEffect, useEffectEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { HeroRunResponseDto } from "@lootlog/client/main";
import { useSocket } from "@/contexts/socket-context";
import { useReconnectCatchUp } from "@/hooks/use-reconnect-catch-up";
import { queryKeys } from "@/lib/query-keys";
import { upsertHeroRun } from "@/hooks/api/hero-runs-cache";

export const useHeroRunsSocket = () => {
  const { socket, connected, joined } = useSocket();
  const queryClient = useQueryClient();

  const handleUpdate = useEffectEvent((run: HeroRunResponseDto) =>
    upsertHeroRun(queryClient, run),
  );

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- gateway socket listener for hero run updates
  useEffect(() => {
    if (!connected || !joined || !socket) return;

    const onUpdate = (run: HeroRunResponseDto) => handleUpdate(run);

    socket.on("hero-run.updated", onUpdate);

    return () => {
      socket.off("hero-run.updated", onUpdate);
    };
  }, [connected, joined, socket]);

  useReconnectCatchUp(() => {
    void queryClient.invalidateQueries({ queryKey: queryKeys.allHeroRuns() });
  });
};
