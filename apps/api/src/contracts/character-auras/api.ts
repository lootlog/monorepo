import {
  apiGroup,
  BearerSecurityMiddleware,
  httpErrors,
} from "#src/contracts/api-shared";
import { HttpApiEndpoint, OpenApi } from "effect/http-api";
import {
  CharacterAuraQuery,
  CharacterAurasResponse,
  OwnCharacterAuraResponse,
  UpdateOwnCharacterAuraRequest,
} from "./schemas.js";

export class CharacterAurasGroup extends apiGroup("character-auras")
  .add(
    HttpApiEndpoint.get("getAuras", "/character-auras", {
      query: CharacterAuraQuery,
      success: CharacterAurasResponse,
    })
      .annotate(OpenApi.Summary, "Get character auras")
      .annotate(
        OpenApi.Description,
        "List every Margonem character that wears an aura, with its account, for any signed-in user; the list names no Lootlog user",
      ),
    HttpApiEndpoint.get("getOwnAura", "/users/@me/character-aura", {
      query: CharacterAuraQuery,
      success: OwnCharacterAuraResponse,
    })
      .annotate(OpenApi.Summary, "Get own character aura")
      .annotate(
        OpenApi.Description,
        "Return the user's equipped auras and available choices. canChange covers general auras. personalAuraIds lists all personal choices available in the requested catalog, including shared auras.",
      ),
    HttpApiEndpoint.put("updateOwnAura", "/users/@me/character-aura", {
      query: CharacterAuraQuery,
      payload: UpdateOwnCharacterAuraRequest,
      success: OwnCharacterAuraResponse,
      error: httpErrors(403),
    })
      .annotate(OpenApi.Summary, "Update own character aura")
      .annotate(
        OpenApi.Description,
        "Choose an available aura for a Margonem character or pass null to remove your own choice. General aura access or any personal grant unlocks Kyubi, Blade Court and Leviathan. An unavailable choice returns 403.",
      ),
  )
  .middleware(BearerSecurityMiddleware) {}
