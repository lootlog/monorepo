import { useEffect, useState } from "react";
import { useSocket } from "@/contexts/socket-context";

const LATENCY_PROBE_INTERVAL_MS = 2_000;

export const useHeartbeatLatency = (visible: boolean) => {
  const { socket } = useSocket();

  const [heartbeatLatencyMs, setHeartbeatLatencyMs] = useState<number | null>(
    null,
  );

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- socket heartbeat latency subscription
  useEffect(
    () => socket?.subscribeHeartbeatLatency(setHeartbeatLatencyMs),
    [socket],
  );

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- interval that probes the socket latency while it is shown
  useEffect(() => {
    if (!socket || !visible) return;
    socket.probeLatency();

    const interval = setInterval(
      () => socket.probeLatency(),
      LATENCY_PROBE_INTERVAL_MS,
    );

    return () => clearInterval(interval);
  }, [socket, visible]);

  return heartbeatLatencyMs;
};
