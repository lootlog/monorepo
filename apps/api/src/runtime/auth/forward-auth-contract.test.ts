import { expect, test } from "bun:test";
import { BearerSecurityMiddleware } from "#src/contracts/api-shared";
import { LootlogApi } from "#src/http-api/lootlog-api";

const PUBLIC_ENDPOINTS = [
  "health.healthCheck",
  "maps.getWorldAtlas",
  "maps.getWorldMap",
  "maps.getMaps",
  "public-guild-stats-card.getPublicGuildStatsCard",
  "public-wrapped.getSharedWrapped",
  "public-wrapped.getSharedWrappedCard",
  "user-themes.getSharedTheme",
];

test("requires bearer authentication outside the explicit public allowlist", () => {
  const publicEndpoints: string[] = [];

  for (const group of Object.values(LootlogApi.groups)) {
    for (const endpoint of Object.values(group.endpoints)) {
      const identifier = `${group.identifier}.${endpoint.identifier}`;

      if (endpoint.middlewares.has(BearerSecurityMiddleware)) {
        continue;
      } else {
        publicEndpoints.push(identifier);
      }
    }
  }

  expect(publicEndpoints).toEqual(PUBLIC_ENDPOINTS);
});
