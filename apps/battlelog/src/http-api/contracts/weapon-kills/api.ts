import { Unauthorized } from "../errors.js";
import { HttpApiEndpoint, HttpApiGroup, OpenApi } from "effect/http-api";
import { BearerSecurityMiddleware } from "@lootlog/protocol/http/bearer-security";
import {
  CharacterWeaponKillsResponseDto_Output,
  RecordWeaponKillsDto,
  GetCharacterWeaponKillsPathParams,
  WeaponKillsDto_Output,
} from "./schemas.js";

export class WeaponKillsGroup extends HttpApiGroup.make("weapon-kills").add(
  HttpApiEndpoint.post("recordWeaponKills", "/weapon-kills", {
    payload: RecordWeaponKillsDto,
    error: Unauthorized,
    success: WeaponKillsDto_Output,
  })
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "recordWeaponKills")
    .annotate(OpenApi.Summary, "Record finishing blows dealt with a weapon")
    .annotate(
      OpenApi.Description,
      "Credits the finishing blows the character dealt to players in the submitted battle log to its main weapon, and returns that weapon's counter. A resubmitted log counts once.",
    ),
  HttpApiEndpoint.get(
    "getCharacterWeaponKills",
    "/weapon-kills/:world/:characterId",
    {
      params: GetCharacterWeaponKillsPathParams,
      error: Unauthorized,
      success: CharacterWeaponKillsResponseDto_Output,
    },
  )
    .middleware(BearerSecurityMiddleware)
    .annotate(OpenApi.Identifier, "getCharacterWeaponKills")
    .annotate(OpenApi.Summary, "Get the weapon kill counters of a character"),
) {}
