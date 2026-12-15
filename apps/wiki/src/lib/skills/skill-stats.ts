import type { SkillRanks } from "@lootlog/domain/equipment-set";
import {
  type SkillDefinition,
  skillRankStats,
  skillState,
  skillValueAt,
  type SkillWeapon,
} from "@/lib/skills/skill-tree";

export type SkillBonuses = ReadonlyMap<string, number>;

const PASSIVE_STATS = new Set([
  "hp",
  "hpbon",
  "ac",
  "ac2_per",
  "manabon",
  "manastr",
  "energybon",
  "managain",
  "energygain",
  "act",
  "sa1",
  "sa-clothes",
  "dmgmulabsolute",
  "agi",
  "str1h",
  "str2h",
  "of-str",
  "firebon",
  "frostbon",
  "lightbon",
  "crit",
  "critval",
  "of-crit",
  "of-critval",
  "of-thirdatt",
  "critmval_f",
  "critmval_c",
  "critmval_l",
  "fastarrow",
  "evade_per",
  "decevade_per",
  "blok_per",
  "combo-block",
  "combo-crit",
  "parry",
  "engback",
  "rage",
  "rage_3turns",
  "absorb_per",
  "absorbm_per",
  "heal1_per",
  "critslow_per",
  "absorbd",
  "pierce",
  "pierceb",
  "resfire",
  "resfrost",
  "reslight",
  "decblock_per",
  "contra",
  "pcontra",
  "arrowblock",
  "healpower",
  "dmg_to_npc_per",
  "dmg_from_npc_per",
  "dmg_from_player_per",
  "redacdmg_per",
  "redabdest_per",
  "reddest_per",
  "heal_per-enemies",
  "redstun",
  "redslow",
  "slow",
  "woundred",
  "absagain_per",
  "resdmg",
  "acdmg",
  "swing",
  "injure",
  "critwound",
  "poison_lowdmg_per-enemies",
  "actdmg",
  "crush_dmg_physical",
  "critsa",
  "critpoison",
  "heal_per-allies",
  "hp_per-allies",
  "vulture_perw",
  "critrage_perw",
  "critpierce_per",
  "distract",
  "lastcrit",
  "adrenalin_evade",
  "adrenalin_sa",
  "adrenalin_reddest",
  "woundchance",
  "wounddmgbon_perw",
  "of-wounddmgbon_perw",
]);

const WEAPON_BOUND_STATS = new Map<string, SkillWeapon>([
  ["str1h", "1h"],
  ["str2h", "2h"],
  ["of-str", "h"],
]);

const ABSOLUTE_STATS = new Set(["redacdmg_per", "heal_per-enemies"]);

export const sumSkillBonuses = (
  tree: readonly SkillDefinition[],
  ranks: SkillRanks,
  level: number | null,
  weapons: ReadonlySet<SkillWeapon>,
): SkillBonuses => {
  const bonuses = new Map<string, number>();

  for (const skill of tree) {
    const state = skillState(skill, ranks, level, weapons);

    if (state.rank === 0 || state.inactive) continue;

    for (const [key, raw] of skillRankStats(skill, state.rank)) {
      const weapon = WEAPON_BOUND_STATS.get(key);
      const value = skillValueAt(raw, level);

      if (
        !PASSIVE_STATS.has(key) ||
        value === undefined ||
        (weapon && !weapons.has(weapon))
      ) {
        continue;
      }

      bonuses.set(
        key,
        (bonuses.get(key) ?? 0) +
          (ABSOLUTE_STATS.has(key) ? Math.abs(value) : value),
      );
    }
  }

  return bonuses;
};

type SkillStat = {
  id: string;
  key: string;
  unit?: "%";
};

export const SKILL_STATS: readonly SkillStat[] = [
  { id: "critmvalFire", key: "critmval_f", unit: "%" },
  { id: "critmvalFrost", key: "critmval_c", unit: "%" },
  { id: "critmvalLight", key: "critmval_l", unit: "%" },
  { id: "ofThirdAttack", key: "of-thirdatt", unit: "%" },
  { id: "pcontra", key: "pcontra", unit: "%" },
  { id: "arrowblock", key: "arrowblock", unit: "%" },
  { id: "decblock", key: "decblock_per", unit: "%" },
  { id: "fastarrow", key: "fastarrow", unit: "%" },
  { id: "engback", key: "engback", unit: "%" },
  { id: "rage", key: "rage_3turns", unit: "%" },
  { id: "critslow", key: "critslow_per", unit: "%" },
  { id: "comboCrit", key: "combo-crit" },
  { id: "comboBlock", key: "combo-block" },
  { id: "wounddmg", key: "wounddmgbon_perw", unit: "%" },
  { id: "ofWounddmg", key: "of-wounddmgbon_perw", unit: "%" },
  { id: "healpower", key: "healpower", unit: "%" },
  { id: "absagain", key: "absagain_per", unit: "%" },
  { id: "absorbd", key: "absorbd", unit: "%" },
  { id: "dmgToNpc", key: "dmg_to_npc_per", unit: "%" },
  { id: "dmgFromNpc", key: "dmg_from_npc_per", unit: "%" },
  { id: "dmgFromPlayer", key: "dmg_from_player_per", unit: "%" },
  { id: "redacdmg", key: "redacdmg_per", unit: "%" },
  { id: "redabdest", key: "redabdest_per", unit: "%" },
  { id: "reddest", key: "reddest_per", unit: "%" },
  { id: "lowheal", key: "heal_per-enemies", unit: "%" },
  { id: "redstun", key: "redstun", unit: "%" },
  { id: "managain", key: "managain" },
  { id: "energygain", key: "energygain" },
];

export const skillStatValue = (bonuses: SkillBonuses, stat: SkillStat) =>
  bonuses.get(stat.key);
