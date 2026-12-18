import { createContext } from "react";
import type { GatewayClient } from "@/lib/gateway-client";

export type GatewayProviderValue = {
  connected: boolean;
  joined: boolean;
  initializing?: boolean;
  socket: GatewayClient;
};

export const GatewayContext = createContext<GatewayProviderValue | undefined>(
  undefined,
);

GatewayContext.displayName = "GatewayContext";
