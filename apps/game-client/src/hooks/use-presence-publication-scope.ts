import { useEffect } from "react";
import { useCurrentCharacterCatchingGuildIds } from "@/hooks/api/use-lootlog-characters-config";
import { getSocket } from "@/lib/socket";

export const usePresencePublicationScope = () => {
  const organizationIds = useCurrentCharacterCatchingGuildIds();

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- sets the organizations the socket publishes presence to
  useEffect(() => {
    getSocket().setPresenceOrganizations(organizationIds);
  }, [organizationIds]);

  return organizationIds;
};
