import { useEffect, useState } from "react";
import { resetTransientRuntimeState } from "@/composition/runtime-state";
import { useLoginWebsiteStore } from "@/hooks/auth/use-login-state";
import { queryClient } from "@/lib/query-client";
import { disposeSocket } from "@/lib/socket";
import { disposeSoundPlayback } from "@/lib/shared-audio-playback";
import { useLogsStore } from "@/store/logs.store";
import { stopRuntimeCapture } from "@/lib/margonem-runtime/runtime-event-pipeline";

type ActiveUserSession = {
  userId: string | null;
  isSettled: boolean;
  discardStartup: boolean;
};

export const useActiveUserId = ({
  userId,
  isSettled,
  discardStartup,
}: ActiveUserSession) => {
  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- clears the login-website flag in its store once a session appears
  useEffect(() => {
    if (userId !== null)
      useLoginWebsiteStore.setState({ websiteOpened: false });
  }, [userId]);

  const [activeUserId, setActiveUserId] = useState<string | null>();

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync, react-doctor/no-derived-state-effect -- disposes the previous user's socket, sound playback, caches and runtime state before switching users
  useEffect(() => {
    if (discardStartup && activeUserId === undefined) stopRuntimeCapture();

    if (!isSettled || activeUserId === userId) return;

    if (activeUserId !== undefined) {
      stopRuntimeCapture();
      disposeSocket();
      disposeSoundPlayback();
      queryClient.clear();
      resetTransientRuntimeState();
      useLogsStore.getState().clearActions();
    }

    // oxlint-disable-next-line react/set-state-in-effect, react-hooks-js/set-state-in-effect, react-doctor/no-derived-state -- the active user changes only after the previous user's socket, caches and runtime state are disposed
    setActiveUserId(userId);
  }, [isSettled, activeUserId, userId, discardStartup]);

  return activeUserId;
};
