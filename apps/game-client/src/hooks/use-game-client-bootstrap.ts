import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { startGameClientBootstrap } from "@/lib/game-client-bootstrap";

export const useGameClientBootstrap = () => {
  const queryClient = useQueryClient();

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- starts the game client bootstrap and stops it on unmount
  useEffect(() => startGameClientBootstrap(queryClient), [queryClient]);
};
