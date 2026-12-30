import type { ServerEvent } from "@lootlog/protocol/realtime";
import { renderHook } from "@testing-library/react";
import {
  createPresencePolicy,
  type createOnlinePlayersTest,
} from "@/test/online-players-fixtures";
import { usePlayersPresence } from "./use-players-presence";

export const permissionEvent = (
  accessPolicy: ReturnType<typeof createPresencePolicy>,
): ServerEvent => ({
  v: 1,
  type: "permissions.updated",
  data: {
    changes: [],
    organizationIds: accessPolicy.organizations.map(
      (row) => row.organizationId,
    ),
    subscriptionScopes: [],
    accessPolicy,
  },
});

export const mountPresence = async (
  harness: ReturnType<typeof createOnlinePlayersTest>,
) => {
  const result = renderHook(() => usePlayersPresence("guild-1", "alpha"), {
    wrapper: harness.wrapper,
  });

  harness.open();
  await harness.join(["guild-1"], createPresencePolicy());

  return result;
};
