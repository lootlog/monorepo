import { getApiErrorStatus } from "@lootlog/client/transport";
import { useEffect, useEffectEvent } from "react";

export const useResetRejectedBattlePanelCursor = ({
  cursor,
  error,
  reset,
}: {
  cursor: string | null | undefined;
  error: unknown;
  reset: () => void;
}) => {
  const rejected = !!cursor && getApiErrorStatus(error) === 400;
  const resetRejectedCursor = useEffectEvent(reset);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- drops a cursor the API rejected from the URL
  useEffect(() => {
    if (rejected) resetRejectedCursor();
  }, [rejected]);
};
