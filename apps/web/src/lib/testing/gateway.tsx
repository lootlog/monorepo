import {
  RealtimeClient,
  type ServerEvent,
  type RealtimeConnectionState,
} from "@lootlog/client/realtime";
import { createAccessPolicySnapshot } from "@lootlog/protocol/realtime/access-policy";
import type { Capability } from "@lootlog/schema/permissions";
import { vi } from "vitest";
import type { PropsWithChildren } from "react";
import { GatewayClient, type GatewayClientEvent } from "@/lib/gateway-client";
import { GatewayContext } from "@/contexts/gateway-context";

export const createTestAccessPolicy = (
  organizationIds: readonly string[],
  permissions: Capability[] = [],
) =>
  createAccessPolicySnapshot(
    organizationIds.map((id) => ({
      guild: { id, ownerId: "owner" },
      roles: [{ permissions, lvlRangeFrom: 0, lvlRangeTo: 500 }],
    })),
    "discord-member",
  );

export const createTestGateway = (
  options: { connected?: boolean; joined?: boolean } = {},
) => {
  const eventListeners = new Set<(event: ServerEvent) => void>();
  const stateListeners = new Set<(state: RealtimeConnectionState) => void>();
  vi.spyOn(RealtimeClient.prototype, "subscribe").mockImplementation(
    (listener) => {
      eventListeners.add(listener);

      return () => {
        eventListeners.delete(listener);
      };
    },
  );
  vi.spyOn(RealtimeClient.prototype, "subscribeState").mockImplementation(
    (listener) => {
      stateListeners.add(listener);

      return () => {
        stateListeners.delete(listener);
      };
    },
  );
  const request = vi.spyOn(RealtimeClient.prototype, "request");
  const socket = new GatewayClient();

  const wrapper = ({ children }: PropsWithChildren) => (
    <GatewayContext
      value={{
        socket,
        connected: options.connected ?? true,
        joined: options.joined ?? options.connected ?? true,
      }}
    >
      {children}
    </GatewayContext>
  );

  return {
    socket,
    request,
    wrapper,
    deliver: (event: ServerEvent) =>
      eventListeners.forEach((listener) => listener(event)),
    setConnectionState: (state: RealtimeConnectionState) =>
      stateListeners.forEach((listener) => listener(state)),
  };
};

export const deliverGatewayLifecycleEvent = (
  gateway: ReturnType<typeof createTestGateway>,
  event: GatewayClientEvent,
  organizationIds: string[],
) => {
  if (event === "connect") {
    gateway.setConnectionState("ready");

    return;
  }

  if (event === "disconnect") {
    gateway.setConnectionState("disconnected");

    return;
  }

  if (event === "join") {
    gateway.deliver({
      v: 1,
      type: "session.joined",
      data: {
        connectionId: "connection-1",
        organizationIds,
        subscriptionScopes: [],
        accessPolicy: createTestAccessPolicy(organizationIds),
      },
    });

    return;
  }

  if (event === "access.updated") {
    gateway.deliver({
      v: 1,
      type: "permissions.updated",
      data: {
        changes: [],
        organizationIds,
        subscriptionScopes: [],
        accessPolicy: createTestAccessPolicy(organizationIds),
      },
    });

    return;
  }

  throw new Error("Unexpected gateway lifecycle event");
};
