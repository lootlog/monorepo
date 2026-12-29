import type { CharacterAuraId } from "@lootlog/schema/character-aura";
import { ADMIN_AURAS } from "./presets/admin";
import { HEROIC_AURAS } from "./presets/heroic";
import { LEGENDARY_AURAS } from "./presets/legendary";
import { PERSONAL_AURAS } from "./presets/personal";
import { SHOWCASE_AURAS } from "./presets/showcase";
import { UNIQUE_AURAS } from "./presets/unique";
import type { AuraPreset } from "./presets/preset";

export const AURAS: Record<CharacterAuraId, AuraPreset> = {
  ...HEROIC_AURAS,
  ...UNIQUE_AURAS,
  ...LEGENDARY_AURAS,
  ...PERSONAL_AURAS,
  ...ADMIN_AURAS,
  ...SHOWCASE_AURAS,
};
