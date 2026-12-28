import { Schema } from "effect";
import { GameVersionSchema } from "@lootlog/schema/game-version";
import {
  CharacterAuraIdSchema,
  PersonalCharacterAuraIdSchema,
} from "@lootlog/schema/character-aura";

const MargonemId = Schema.String.check(Schema.isPattern(/^[1-9]\d{0,19}$/));

export const CharacterAuraQuery = Schema.Struct({
  auraCatalog: Schema.optionalKey(
    Schema.Literals(["2", "3"]).annotate({
      description:
        "Return auras through the requested catalog version. Version 2 adds Kyubi, Blade Court and Leviathan. Version 3 adds Oni Guardian, Paper Cranes and Storm Wolf. Omit for the original catalog.",
    }),
  ),
});

export type CharacterAuraQuery = typeof CharacterAuraQuery.Type;

const CharacterAuraResponse = Schema.Struct({
  gameVersion: GameVersionSchema,
  gameAccountId: Schema.String,
  characterId: Schema.String,
  auraId: CharacterAuraIdSchema,
}).annotate({ identifier: "CharacterAuraResponseDto" });

export const OwnCharacterAuraResponse = Schema.Struct({
  auras: Schema.Array(CharacterAuraResponse),
  canChange: Schema.Boolean,
  personalAuraIds: Schema.Array(PersonalCharacterAuraIdSchema),
  canGrant: Schema.Boolean,
}).annotate({ identifier: "OwnCharacterAuraResponseDto" });

export type OwnCharacterAuraResponse = typeof OwnCharacterAuraResponse.Type;

export const UpdateOwnCharacterAuraRequest = Schema.Struct({
  gameVersion: Schema.optionalKey(GameVersionSchema),
  gameAccountId: MargonemId,
  characterId: MargonemId,
  auraId: Schema.NullOr(CharacterAuraIdSchema),
}).annotate({ identifier: "UpdateOwnCharacterAuraDto" });

export type UpdateOwnCharacterAuraRequest =
  typeof UpdateOwnCharacterAuraRequest.Type;

export const CharacterAurasResponse = Schema.Struct({
  auras: Schema.Array(CharacterAuraResponse),
}).annotate({ identifier: "CharacterAurasResponseDto" });

export type CharacterAurasResponse = typeof CharacterAurasResponse.Type;
