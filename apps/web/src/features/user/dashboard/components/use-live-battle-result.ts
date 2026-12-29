import { useEffect, useEffectEvent, useState } from "react";
import type { UseQueryResult } from "@tanstack/react-query";
import { useGateway } from "@/hooks/utils/use-gateway";
import type { GatewayClient, GatewayClientEvents } from "@/lib/gateway-client";
import type { BattlesListResponseDto } from "@lootlog/client/battlelog";
import { useThemeReactions } from "@/themes/use-theme-reactions";

const MAX_AGE = 15_000;

export function useLiveBattleResult(
  query: UseQueryResult<BattlesListResponseDto>,
) {
  const { socket } = useGateway();
  const { enabled, recentOnly } = useThemeReactions();
  const [arrival, setArrival] = useState<string>();

  const isNew = useEffectEvent(
    (id: string) =>
      query.data !== undefined &&
      !query.data.battles.some((battle) => battle.id === id),
  );

  const refresh = useEffectEvent(() => query.refetch());

  const react = useEffectEvent((id: string) => {
    if (enabled && recentOnly && !document.hidden) setArrival(id);
  });

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- Subscribe to owner-only battle hints for the visible dashboard
  useEffect(
    () =>
      subscribeBattleResults(socket, {
        isNew: (id) => isNew(id),
        refresh: () => refresh(),
        show: (id) => react(id),
        clear: () => setArrival(undefined),
      }),
    [socket],
  );

  return arrival;
}

function subscribeBattleResults(
  socket: GatewayClient,
  actions: {
    isNew: (id: string) => boolean;
    refresh: UseQueryResult<BattlesListResponseDto>["refetch"];
    show: (id: string) => void;
    clear: () => void;
  },
) {
  let latest = Date.now();
  let pending: ReturnType<typeof setTimeout> | undefined;
  let clear: ReturnType<typeof setTimeout> | undefined;
  let sequence = 0;

  const reset = () => {
    sequence += 1;
    latest = Date.now();
    clearTimeout(pending);
    clearTimeout(clear);
    actions.clear();
  };

  const onResult = ({
    battleId,
    occurredAt,
  }: GatewayClientEvents["battle.recorded"]) => {
    const time = Date.parse(occurredAt);
    const age = Date.now() - time;

    if (
      !Number.isFinite(time) ||
      time <= latest ||
      age < 0 ||
      age > MAX_AGE ||
      document.hidden ||
      !actions.isNew(battleId)
    )
      return;
    latest = time;
    sequence += 1;
    const ticket = sequence;
    clearTimeout(pending);
    pending = setTimeout(async () => {
      const result = await actions.refresh();

      if (
        sequence !== ticket ||
        Date.now() - time > MAX_AGE ||
        !result.isSuccess ||
        !result.data.battles.some((battle) => battle.id === battleId)
      )
        return;
      actions.show(battleId);
      clearTimeout(clear);
      clear = setTimeout(() => actions.clear(), 900);
    }, 250);
  };

  socket.on("battle.recorded", onResult);
  socket.on("disconnect", reset);
  socket.on("join", reset);
  document.addEventListener("visibilitychange", reset);

  return () => {
    sequence += 1;
    clearTimeout(pending);
    clearTimeout(clear);
    socket.off("battle.recorded", onResult);
    socket.off("disconnect", reset);
    socket.off("join", reset);
    document.removeEventListener("visibilitychange", reset);
  };
}
