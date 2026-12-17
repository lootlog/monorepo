import type { PublicApiOperation } from "../public-api-policy.js";

export const CATALOG_OPERATIONS = [
  {
    service: "catalog",
    method: "GET",
    path: "/healthz",
    operationId: "healthCheck",
    access: "session-only",
    data: "public",
  },
  {
    service: "catalog",
    method: "GET",
    path: "/catalog/items",
    operationId: "getItems",
    access: "read",
    data: "public",
  },
  {
    service: "catalog",
    method: "GET",
    path: "/catalog/npcs",
    operationId: "getNpcs",
    access: "read",
    data: "public",
  },
  {
    service: "catalog",
    method: "GET",
    path: "/catalog/events",
    operationId: "getEvents",
    access: "read",
    data: "public",
  },
  {
    service: "catalog",
    method: "GET",
    path: "/catalog/index",
    operationId: "getCatalogIndex",
    access: "read",
    data: "public",
  },
] as const satisfies readonly PublicApiOperation[];
