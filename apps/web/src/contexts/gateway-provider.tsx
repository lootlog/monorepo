/* oxlint-disable react-doctor/context-provider-value-from-unmemoized-local-literal -- Vite React Compiler output caches this provider value and its callbacks by their actual dependencies; verified through the running Vite module transform. */
import { GatewayContext, type GatewayProviderValue } from "./gateway-context";
import React, {
  useEffect,
  useEffectEvent,
  useState,
  useSyncExternalStore,
} from "react";
import { useTimeout } from "usehooks-ts";
import { useKillStatsUpdates } from "@/hooks/utils/use-kill-stats-updates";
import {
  socket,
  type GatewayAccessUpdate,
  type GatewayJoin,
} from "@/lib/gateway-client";
import { useUser } from "@/hooks/api/user/use-user";
import {
  invalidateGetCurrentUserAccessibleGuilds,
  useGetCurrentUserAccessibleGuilds,
} from "@lootlog/client/main";
import { useQueryClient } from "@tanstack/react-query";
import { LootUnreadProvider } from "./loot-unread-provider";
import { reconcileEventPolicyQueries } from "@/lib/reconcile-event-policy-queries";

type Props = {
  children: React.ReactNode;
};

const subscribeConnection = (listener: () => void) => {
  socket.on("connect", listener);
  socket.on("disconnect", listener);

  return () => {
    socket.off("connect", listener);
    socket.off("disconnect", listener);
  };
};

const isConnected = () => socket.connected;

export const GatewayProvider: React.FC<Props> = ({ children }) => {
  useKillStatsUpdates(socket);
  const queryClient = useQueryClient();
  const { user } = useUser();
  const { data: guilds } = useGetCurrentUserAccessibleGuilds();
  const connected = useSyncExternalStore(subscribeConnection, isConnected);

  const [phase, setPhase] = useState<"initial" | "joined" | "disconnected">(
    "initial",
  );

  const joined = phase === "joined";

  const canConnect = Boolean(user && guilds?.length);

  useTimeout(
    () =>
      setPhase((current) => (current === "initial" ? "disconnected" : current)),
    phase === "initial" && canConnect ? 3000 : null,
  );

  const handleDisconnect = useEffectEvent(() => {
    setPhase("disconnected");
  });

  const handleJoin = useEffectEvent((data: GatewayJoin) => {
    if (data.recover)
      void reconcileEventPolicyQueries(queryClient, data.accessPolicyChanges);

    setPhase("joined");
  });

  const emitJoin = useEffectEvent(() => {
    if (connected && canConnect) {
      socket.join();
    }
  });

  const handlePermissionsUpdated = useEffectEvent(
    (data: GatewayAccessUpdate) => {
      void reconcileEventPolicyQueries(queryClient, data.accessPolicyChanges);
      void invalidateGetCurrentUserAccessibleGuilds(queryClient);
    },
  );

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- gateway socket listeners for disconnect, join and access updates
  useEffect(() => {
    socket.on("disconnect", handleDisconnect);
    socket.on("join", handleJoin);
    socket.on("access.updated", handlePermissionsUpdated);

    return () => {
      socket.off("disconnect", handleDisconnect);
      socket.off("join", handleJoin);
      socket.off("access.updated", handlePermissionsUpdated);
    };
  }, []);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- opens the gateway socket while the user may connect and closes it otherwise
  useEffect(() => {
    if (!canConnect) {
      socket.disconnect();

      return;
    }

    socket.connect();

    return () => socket.disconnect();
  }, [canConnect]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- joins the gateway rooms whenever the socket is connected but not yet joined
  useEffect(() => {
    if (connected && canConnect && !joined) {
      emitJoin();
    }
  }, [connected, canConnect, joined]);

  const value: GatewayProviderValue = {
    connected,
    socket,
    joined,
    initializing: phase === "initial" && canConnect,
  };

  return (
    <GatewayContext.Provider value={value}>
      <LootUnreadProvider>{children}</LootUnreadProvider>
    </GatewayContext.Provider>
  );
};
