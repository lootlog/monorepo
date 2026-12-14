import { useEffect, useState } from "react";

const TICK_MS = 1000;

export const useElapsedSeconds = (startedAt: number) => {
  const [now, setNow] = useState(() => Date.now());

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- ticks the wall clock once a second while the elapsed time is on screen
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), TICK_MS);

    return () => window.clearInterval(timer);
  }, []);

  return Math.max(0, Math.floor((now - startedAt) / TICK_MS));
};

export const formatElapsed = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
