import { formatDecimal } from "@lootlog/domain/locale";
import { MAX_RESISTANCE, type CharacterStats } from "@/lib/character-stats";
import type { DamageTypeKey } from "@/lib/damage-types";

type DefenceChance = {
  value: (stats: CharacterStats) => number;
  beforeCap: (stats: CharacterStats) => number;
};

type CharacterStatLine = {
  id: string;
  unit?: "%";
  value: (stats: CharacterStats) => number;
  max?: (stats: CharacterStats) => number;
  chance?: DefenceChance;
  element?: DamageTypeKey;
  always?: true;
};

export const CHARACTER_STAT_SECTIONS: ReadonlyArray<{
  id: "attack" | "defence" | "power" | "basic";
  lines: readonly CharacterStatLine[];
}> = [
  {
    id: "attack",
    lines: [
      {
        id: "physical",
        value: (stats) => stats.physical.min,
        max: (stats) => stats.physical.max,
        always: true,
      },
      {
        id: "offhand",
        value: (stats) => stats.offhand.min,
        max: (stats) => stats.offhand.max,
      },
      {
        id: "fire",
        element: "fire",
        value: (stats) => stats.fire.min,
        max: (stats) => stats.fire.max,
      },
      {
        id: "light",
        element: "light",
        value: (stats) => stats.light.min,
        max: (stats) => stats.light.max,
      },
      {
        id: "frost",
        element: "frost",
        value: (stats) => stats.frost.min,
        max: (stats) => stats.frost.max,
      },
      { id: "frostSlow", value: (stats) => stats.frostSlow },
      {
        id: "poison",
        element: "poison",
        value: (stats) => stats.poison.damage,
      },
      { id: "poisonSlow", value: (stats) => stats.poison.slow },
      {
        id: "wound",
        element: "wound",
        value: (stats) => stats.wound.damage,
      },
      { id: "woundChance", unit: "%", value: (stats) => stats.wound.chance },
      { id: "offhandPoison", value: (stats) => stats.offhandPoison.damage },
      { id: "offhandPoisonSlow", value: (stats) => stats.offhandPoison.slow },
      { id: "offhandWound", value: (stats) => stats.offhandWound.damage },
      {
        id: "offhandWoundChance",
        unit: "%",
        value: (stats) => stats.offhandWound.chance,
      },
      { id: "physicalBonus", unit: "%", value: (stats) => stats.physicalBonus },
      { id: "attackSpeed", value: (stats) => stats.attackSpeed, always: true },
      { id: "enemySlow", value: (stats) => stats.enemySlow },
      {
        id: "critChance",
        unit: "%",
        value: (stats) => stats.critChance,
        always: true,
      },
      {
        id: "critValue",
        unit: "%",
        value: (stats) => stats.critValue,
        always: true,
      },
      {
        id: "critMagicValue",
        unit: "%",
        value: (stats) => stats.critMagicValue,
        always: true,
      },
      {
        id: "offhandCritChance",
        unit: "%",
        value: (stats) => (stats.offhand.max > 0 ? stats.offhandCritChance : 0),
      },
      {
        id: "offhandCritValue",
        unit: "%",
        value: (stats) => (stats.offhand.max > 0 ? stats.offhandCritValue : 0),
      },
      { id: "pierce", unit: "%", value: (stats) => stats.pierce },
      { id: "evadeReduction", value: (stats) => stats.evadeReduction },
      { id: "armorDestruction", value: (stats) => stats.armorDestruction },
      { id: "absorbDestruction", value: (stats) => stats.absorbDestruction },
      {
        id: "resistanceDestruction",
        unit: "%",
        value: (stats) => stats.resistanceDestruction,
      },
      { id: "enemyHealingCut", value: (stats) => stats.enemyHealingCut },
    ],
  },
  {
    id: "defence",
    lines: [
      { id: "armor", value: (stats) => stats.armor, always: true },
      {
        id: "evadePoints",
        value: (stats) => stats.evadePoints,
        chance: {
          value: (stats) => stats.evadeChance,
          beforeCap: (stats) => stats.evadeChanceBeforeCap,
        },
        always: true,
      },
      {
        id: "blockPoints",
        value: (stats) => stats.blockPoints,
        chance: {
          value: (stats) => stats.blockChance,
          beforeCap: (stats) => stats.blockChanceBeforeCap,
        },
      },
      { id: "absorb", value: (stats) => stats.absorb },
      { id: "absorbMagic", value: (stats) => stats.absorbMagic },
      { id: "absorbLimit", value: (stats) => stats.absorbLimit },
      {
        id: "resFire",
        element: "fire",
        unit: "%",
        value: (stats) => Math.min(MAX_RESISTANCE, stats.resFire),
      },
      {
        id: "resLight",
        element: "light",
        unit: "%",
        value: (stats) => Math.min(MAX_RESISTANCE, stats.resLight),
      },
      {
        id: "resFrost",
        element: "frost",
        unit: "%",
        value: (stats) => Math.min(MAX_RESISTANCE, stats.resFrost),
      },
      {
        id: "resistPoison",
        element: "poison",
        unit: "%",
        value: (stats) => stats.resistPoison,
      },
      {
        id: "resistWound",
        element: "wound",
        unit: "%",
        value: (stats) => stats.resistWound,
      },
      {
        id: "slowResistance",
        unit: "%",
        value: (stats) => stats.slowResistance,
      },
      { id: "pierceBlock", unit: "%", value: (stats) => stats.pierceBlock },
      { id: "counterChance", unit: "%", value: (stats) => stats.counterChance },
      { id: "parryChance", unit: "%", value: (stats) => stats.parryChance },
      { id: "critReduction", unit: "%", value: (stats) => stats.critReduction },
      {
        id: "critValueReduction",
        unit: "%",
        value: (stats) => stats.critValueReduction,
      },
      {
        id: "armorDestructionResist",
        value: (stats) => stats.armorDestructionResist,
      },
      { id: "manaDrainResist", value: (stats) => stats.drainResist.mana },
      { id: "energyDrainResist", value: (stats) => stats.drainResist.energy },
      { id: "healing", value: (stats) => stats.healing },
    ],
  },
  {
    id: "power",
    lines: [
      { id: "mana", value: (stats) => stats.mana },
      { id: "energy", value: (stats) => stats.energy, always: true },
    ],
  },
  {
    id: "basic",
    lines: [
      { id: "hp", value: (stats) => stats.hp, always: true },
      { id: "strength", value: (stats) => stats.strength, always: true },
      { id: "agility", value: (stats) => stats.agility, always: true },
      { id: "intellect", value: (stats) => stats.intellect, always: true },
    ],
  },
];

const rounded = (value: number) => Math.round(value * 100) / 100;

export const characterStatLineValues = (
  stats: CharacterStats,
  line: CharacterStatLine,
) => {
  const value = rounded(line.value(stats));
  const max = line.max ? rounded(line.max(stats)) : value;

  return {
    value,
    max,
    chance: line.chance
      ? {
          value: rounded(line.chance.value(stats)),
          beforeCap: rounded(line.chance.beforeCap(stats)),
        }
      : undefined,
  };
};

export const formatCharacterStatLine = (
  stats: CharacterStats,
  line: CharacterStatLine,
) => {
  const { value, max, chance } = characterStatLineValues(stats, line);
  const unit = line.unit ?? "";

  const shown =
    max === value
      ? `${formatDecimal(value)}${unit}`
      : `${formatDecimal(value)}–${formatDecimal(max)}${unit}`;

  return {
    value: (value + max) / 2,
    text: chance ? `${shown} (${formatDecimal(chance.value)}%)` : shown,
  };
};
