import { HttpApiBuilder } from "effect/http-api";
import { LootlogApi } from "../../lootlog-api.js";
import {
  getGuildPreferences,
  getPreferences,
  patchPreferences,
  toSettingsHttpResponse,
} from "./preferences.operations.js";

export const PreferencesHandlers = HttpApiBuilder.group(
  LootlogApi,
  "preferences",
  (handlers) =>
    handlers
      .handle("getPreferences", ({ query }) =>
        toSettingsHttpResponse(getPreferences(query)),
      )
      .handle("getGuildPreferences", ({ query }) =>
        toSettingsHttpResponse(getGuildPreferences(query)),
      )
      .handle("patchPreferences", ({ payload }) =>
        toSettingsHttpResponse(patchPreferences(payload)),
      ),
);
