import type { PersonalCharacterAuraId } from "@lootlog/schema/character-aura";
import { bladecourt } from "./bladecourt";
import type { AuraKit } from "./kit";
import { kyubi } from "./kyubi";
import { leviathan } from "./leviathan";

export const KITS: Record<PersonalCharacterAuraId, AuraKit> = {
  kyubi,
  bladecourt,
  leviathan,
};
