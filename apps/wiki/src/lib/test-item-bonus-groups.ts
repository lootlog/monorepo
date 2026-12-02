import type { BonusKey } from "@lootlog/domain/item-creation";

export const TEST_ITEM_BONUS_GROUPS = [
  { id: "attributes", keys: ["da", "ds", "dz", "di"] },
  { id: "life", keys: ["hp", "heal", "adest"] },
  { id: "critical", keys: ["crit", "critval", "critmval", "lowcrit"] },
  {
    id: "damageMultipliers",
    keys: [
      "dmgmul",
      "dmgmulphysical",
      "dmgmulfire",
      "dmgmulfrost",
      "dmgmullight",
      "dmgmulpoison",
      "dmgmulwound",
      "dmgmulabsolute",
    ],
  },
  { id: "attackSpeed", keys: ["sa", "slow"] },
  {
    id: "defence",
    keys: ["evade", "blok", "ac", "absorb", "absorbm", "pierceb", "armorup"],
  },
  { id: "resistances", keys: ["act", "resfire", "resfrost", "reslight"] },
  { id: "energyMana", keys: ["energybon", "manabon", "enfatig", "manafatig"] },
  {
    id: "weakening",
    keys: ["acdmg", "resdmg", "abdest", "lowevade", "pierce"],
  },
  { id: "weapon", keys: ["attackup", "contra"] },
  { id: "other", keys: ["raritymod"] },
] as const satisfies ReadonlyArray<{
  id: string;
  keys: ReadonlyArray<BonusKey>;
}>;

const ENGINE_NAME: Partial<Record<BonusKey, string>> = {
  attackup: "atak",
  armorup: "obrona",
};

export const bonusEngineName = (key: BonusKey) => ENGINE_NAME[key] ?? key;
