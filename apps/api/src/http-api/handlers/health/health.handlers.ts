import { Effect } from "effect";
import { HttpApiBuilder } from "effect/http-api";
import { LootlogApi } from "../../lootlog-api.js";

export const HealthHandlers = HttpApiBuilder.group(
  LootlogApi,
  "health",
  (handlers) => handlers.handle("healthCheck", () => Effect.void),
);
