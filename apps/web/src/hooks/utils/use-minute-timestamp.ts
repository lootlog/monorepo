import { useEffect, useState } from "react";

export const useMinuteTimestamp = () => {
  const [timestamp, setTimestamp] = useState(Date.now);
  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- interval that refreshes the timestamp every minute
  useEffect(() => {
    const interval = window.setInterval(() => setTimestamp(Date.now()), 60_000);

    return () => window.clearInterval(interval);
  }, []);

  return timestamp;
};
