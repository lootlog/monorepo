import { EMPTY_BATTLE_MASTERY } from "@lootlog/domain/battle-mastery";
import {
  EMPTY_EQUIPMENT_SET,
  encodeEquipmentSet,
  EQUIPMENT_SET_PARAM,
  isCharacterLevel,
  isProfession,
  type EquipmentSet,
} from "@lootlog/domain/equipment-set";
import { PUBLIC_SITE_ORIGINS } from "@lootlog/domain/public-sites";
import { wornEquipment, type WornItem } from "@lootlog/domain/worn-equipment";
import type { CharacterBuild } from "@/store/character-build.store";

type ExportedHero = {
  level: number;
  profession: string;
};

export type WikiSetPage = "/set" | "/simulator";

const characterEquipmentSet = (
  hero: ExportedHero,
  worn: readonly WornItem[],
  build: CharacterBuild | undefined,
): EquipmentSet => ({
  ...EMPTY_EQUIPMENT_SET,
  ...wornEquipment(worn),
  profession: isProfession(hero.profession) ? hero.profession : null,
  level: isCharacterLevel(hero.level) ? hero.level : null,
  skills: build?.skills?.ranks ?? {},
  mastery: build?.mastery
    ? { actions: build.mastery.actions, repeat: build.mastery.repeat }
    : EMPTY_BATTLE_MASTERY,
});

export const characterSetCode = (
  hero: ExportedHero,
  worn: readonly WornItem[],
  build: CharacterBuild | undefined,
) => encodeEquipmentSet(characterEquipmentSet(hero, worn, build));

export const wikiSetPageUrl = (page: WikiSetPage, code: string) => {
  const url = new URL(page, PUBLIC_SITE_ORIGINS.wiki);
  url.searchParams.set(EQUIPMENT_SET_PARAM, code);

  return url.toString();
};
