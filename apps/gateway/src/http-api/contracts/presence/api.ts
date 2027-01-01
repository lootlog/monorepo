import { HttpApiEndpoint, HttpApiGroup, OpenApi } from "effect/http-api";
import {
  GuildPresence,
  GuildPresencePath,
  GuildPresenceQuery,
  PresenceForbidden,
  PresenceUnauthorized,
  PresenceUnavailable,
} from "./schemas.js";

export class PresenceGroup extends HttpApiGroup.make("presence").add(
  HttpApiEndpoint.get(
    "GatewayOrganizationPresence",
    "/organizations/:organizationId/presence",
    {
      params: GuildPresencePath,
      query: GuildPresenceQuery,
      success: GuildPresence,
      error: [PresenceUnauthorized, PresenceForbidden, PresenceUnavailable],
    },
  )
    .annotate(OpenApi.Summary, "Read a Guild's online players")
    .annotate(
      OpenApi.Description,
      "Returns the presence snapshot a WebSocket subscriber with the same identity receives for `organization.presence`. Requires `LOOTLOG_ONLINE_PLAYERS_READ`; locations require `LOOTLOG_PRESENCE_LOCATION_READ`. API keys are refused.",
    ),
) {}
