import { useSyncExternalStore } from "react";
import { useGateway } from "@/hooks/utils/use-gateway";
import {
  OrganizationPresence,
  unavailablePresence,
} from "@/lib/organization-presence";

export const useOrganizationPresence = (guildId: string | undefined) => {
  const { socket, connected, joined, initializing } = useGateway();

  const presence =
    guildId && connected && joined
      ? OrganizationPresence.for(socket, guildId)
      : unavailablePresence;

  const snapshot = useSyncExternalStore(
    presence.subscribe,
    presence.getSnapshot,
  );

  if (initializing && snapshot.status === "unavailable") {
    return { ...snapshot, status: "loading" as const, refetch: undefined };
  }

  return { ...snapshot, refetch: presence.refetch };
};
