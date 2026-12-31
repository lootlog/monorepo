import { Schema } from "effect";
import { GameVersionSchema } from "./game-version.js";

export const PERSONAL_CHARACTER_AURA_IDS = [
  "kyubi",
  "bladecourt",
  "leviathan",
] as const;

const ADMIN_CHARACTER_AURA_IDS = ["cosmos"] as const;

export const CHARACTER_AURA_IDS = [
  "divine",
  "hellfire",
  "frost",
  "void",
  "storm",
  "venom",
  "bloodmoon",
  "astral",
  "prism",
  "spirit",
  "sakura",
  "sandstorm",
  "necro",
  "tide",
  "arcane",
  "conqueror",
  "heavenly",
  "halo",
  "dragon",
  "crown",
  "hearts",
  "koi",
  "shadowcat",
  "nightbloom",
  ...ADMIN_CHARACTER_AURA_IDS,
  ...PERSONAL_CHARACTER_AURA_IDS,
] as const;

export const CharacterAuraIdSchema = Schema.Literals(CHARACTER_AURA_IDS);

export type CharacterAuraId = typeof CharacterAuraIdSchema.Type;

const adminCharacterAuraIds: ReadonlySet<string> = new Set(
  ADMIN_CHARACTER_AURA_IDS,
);

export const isAdminCharacterAuraId = (id: CharacterAuraId): boolean =>
  adminCharacterAuraIds.has(id);

export const PersonalCharacterAuraIdSchema = Schema.Literals(
  PERSONAL_CHARACTER_AURA_IDS,
);

export type PersonalCharacterAuraId = typeof PersonalCharacterAuraIdSchema.Type;

const personalCharacterAuraIds: ReadonlySet<string> = new Set(
  PERSONAL_CHARACTER_AURA_IDS,
);

export const isPersonalCharacterAuraId = (
  id: CharacterAuraId,
): id is PersonalCharacterAuraId => personalCharacterAuraIds.has(id);

export const MAP_AURA_MODES = ["auto", "all", "nearby", "off"] as const;

export type MapAuraMode = (typeof MAP_AURA_MODES)[number];

export const CharacterAurasChangedSchema = Schema.Struct({
  auras: Schema.Array(
    Schema.Struct({
      gameVersion: Schema.optional(GameVersionSchema),
      gameAccountId: Schema.NonEmptyString,
      characterId: Schema.NonEmptyString,
      auraId: Schema.NullOr(Schema.NonEmptyString),
    }),
  ),
});

export type CharacterAurasChanged = typeof CharacterAurasChangedSchema.Type;

export const CharacterAuraGrants = Schema.Struct({
  admin: Schema.Boolean,
  granted: Schema.Boolean,
  personalAuraIds: Schema.Array(PersonalCharacterAuraIdSchema),
});

export type CharacterAuraGrants = typeof CharacterAuraGrants.Type;

export const CharacterAuraGrantHolders = Schema.Struct({
  holders: Schema.Array(
    Schema.Struct({
      userId: Schema.String,
      granted: Schema.Boolean,
      personalAuraIds: Schema.Array(PersonalCharacterAuraIdSchema),
    }),
  ),
});

export type CharacterAuraGrantHolders = typeof CharacterAuraGrantHolders.Type;
