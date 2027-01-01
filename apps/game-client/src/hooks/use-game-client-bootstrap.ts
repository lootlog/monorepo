import { useLayoutEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { startGameClientBootstrap } from "@/lib/game-client-bootstrap";

export const useGameClientBootstrap = () => {
  const queryClient = useQueryClient();

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- registers the shared bootstrap before child query subscriptions start their requests
  useLayoutEffect(() => startGameClientBootstrap(queryClient), [queryClient]);
};
