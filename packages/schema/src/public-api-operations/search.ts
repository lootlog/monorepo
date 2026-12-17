import type { PublicApiOperation } from "../public-api-policy.js";

export const SEARCH_OPERATIONS = [
  {
    service: "search",
    method: "GET",
    path: "/healthz",
    operationId: "healthCheck",
    access: "session-only",
    data: "public",
  },
  {
    service: "search",
    method: "GET",
    path: "/players",
    operationId: "searchPlayers",
    access: "read",
    data: "public",
  },
] as const satisfies readonly PublicApiOperation[];
