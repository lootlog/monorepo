import { Schema } from "effect";
import { GameVersionSchema } from "./game-version.js";

export const PERSONAL_AURA_CATALOG_V2 = [
  "kyubi",
  "bladecourt",
  "leviathan",
] as const;

export const PERSONAL_AURA_CATALOG_V3 = ["oni", "cranes", "stormwolf"] as const;

export const SHARED_PERSONAL_AURA_IDS = [
  ...PERSONAL_AURA_CATALOG_V2,
  ...PERSONAL_AURA_CATALOG_V3,
] as const;

export const PERSONAL_CHARACTER_AURA_IDS = [
  "skyborne",
  "joker",
  "nightowl",
  "sunder",
  "fortyfour",
  "thirteenth",
  "ninepins",
  "threefaces",
  "twineyes",
  "tulipwind",
  ...SHARED_PERSONAL_AURA_IDS,
] as const;

const ADMIN_CHARACTER_AURA_IDS = [
  "sovereign",
  "seraph",
  "eclipse",
  "thunderlord",
  "phoenix",
  "emperor",
  "quake",
  "starlight",
  "seal",
  "cosmos",
  "timelord",
  "winterlord",
  "architect",
  "absolute",
  "ascendant",
  "ascendant2",
  "ascendant3",
  "ascendant4",
] as const;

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
  "aurora",
  "conqueror",
  "heavenly",
  "halo",
  "dragon",
  "crown",
  "wings",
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
