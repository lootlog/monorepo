import type { CharacterAuraId } from "@lootlog/schema/character-aura";
import { ADMIN_AURAS } from "./presets/admin";
import { HEROIC_AURAS } from "./presets/heroic";
import { LEGENDARY_AURAS } from "./presets/legendary";
import { PERSONAL_AURAS } from "./presets/personal";
import { SHOWCASE_AURAS } from "./presets/showcase";
import { UNIQUE_AURAS } from "./presets/unique";
import type { AuraPreset } from "./presets/preset";

export const AURAS: Record<CharacterAuraId, AuraPreset> = {
  divine: LEGENDARY_AURAS.divine,
  hellfire: LEGENDARY_AURAS.hellfire,
  frost: HEROIC_AURAS.frost,
  void: LEGENDARY_AURAS.void,
  storm: LEGENDARY_AURAS.storm,
  venom: HEROIC_AURAS.venom,
  bloodmoon: LEGENDARY_AURAS.bloodmoon,
  astral: LEGENDARY_AURAS.astral,
  prism: LEGENDARY_AURAS.prism,
  spirit: HEROIC_AURAS.spirit,
  sakura: HEROIC_AURAS.sakura,
  sandstorm: HEROIC_AURAS.sandstorm,
  necro: LEGENDARY_AURAS.necro,
  tide: HEROIC_AURAS.tide,
  arcane: LEGENDARY_AURAS.arcane,
  aurora: LEGENDARY_AURAS.aurora,
  conqueror: LEGENDARY_AURAS.conqueror,
  halo: UNIQUE_AURAS.halo,
  dragon: HEROIC_AURAS.dragon,
  crown: HEROIC_AURAS.crown,
  wings: HEROIC_AURAS.wings,
  nightbloom: HEROIC_AURAS.nightbloom,
  shadowcat: LEGENDARY_AURAS.shadowcat,
  koi: HEROIC_AURAS.koi,
  hearts: HEROIC_AURAS.hearts,
  heavenly: LEGENDARY_AURAS.heavenly,
  sovereign: ADMIN_AURAS.sovereign,
  seraph: ADMIN_AURAS.seraph,
  eclipse: ADMIN_AURAS.eclipse,
  thunderlord: ADMIN_AURAS.thunderlord,
  phoenix: ADMIN_AURAS.phoenix,
  emperor: ADMIN_AURAS.emperor,
  quake: ADMIN_AURAS.quake,
  cosmos: SHOWCASE_AURAS.cosmos,
  timelord: SHOWCASE_AURAS.timelord,
  winterlord: SHOWCASE_AURAS.winterlord,
  architect: SHOWCASE_AURAS.architect,
  ascendant: SHOWCASE_AURAS.ascendant,
  ascendant2: SHOWCASE_AURAS.ascendant2,
  ascendant3: SHOWCASE_AURAS.ascendant3,
  ascendant4: SHOWCASE_AURAS.ascendant4,
  absolute: SHOWCASE_AURAS.absolute,
  ...PERSONAL_AURAS,
  starlight: ADMIN_AURAS.starlight,
  seal: ADMIN_AURAS.seal,
};
