import {
  type BattleMastery,
  decodeBattleMastery,
  EMPTY_BATTLE_MASTERY,
  encodeBattleMastery,
} from "./battle-mastery.js";
import {
  type BattleAi,
  type BattleMode,
  type BattleTactics,
  decodeBattleAi,
  decodeBattleModePart,
  decodeLearningSettings,
  decodeTacticRule,
  EMPTY_BATTLE_TACTICS,
  encodeBattleTactics,
  isAiFallbackPart,
  TACTIC_RULE_LIMIT,
  type TacticRule,
  tacticsOf,
} from "./battle-tactics.js";
import {
  EQUIPMENT_SLOTS,
  type EquipmentSlotId,
  findEquipmentSlot,
  handsFit,
} from "./equipment-slots.js";
import { isCrafted, type ItemUpgrade } from "./item-upgrade.js";
import {
  decodeItemUpgrade,
  encodeItemUpgrade,
  ITEM_UPGRADE_PATTERN,
} from "./item-upgrade-link.js";
import {
  PROFESSION_SHORTNAMES,
  type ProfessionShortname,
} from "./profession.js";

export type Profession = ProfessionShortname;

export type SkillRanks = Partial<Record<number, number>>;

export type EquipmentSet = {
  profession: Profession | null;
  level: number | null;
  items: Partial<Record<EquipmentSlotId, number>>;
  upgrades: Partial<Record<EquipmentSlotId, ItemUpgrade>>;
  skills: SkillRanks;
  mastery: BattleMastery;
  tactics: BattleTactics;
};

export const EMPTY_EQUIPMENT_SET: EquipmentSet = {
  profession: null,
  level: null,
  items: {},
  upgrades: {},
  skills: {},
  mastery: EMPTY_BATTLE_MASTERY,
  tactics: EMPTY_BATTLE_TACTICS,
};

const without = <Key extends PropertyKey, Value>(
  record: Partial<Record<Key, Value>>,
  key: Key,
) => {
  const { [key]: _removed, ...rest } = record;

  return rest;
};

export const unequipSlot = (
  set: EquipmentSet,
  slotId: EquipmentSlotId,
): EquipmentSet => ({
  ...set,
  items: without(set.items, slotId),
  upgrades: without(set.upgrades, slotId),
});

const OTHER_HAND: Partial<Record<EquipmentSlotId, EquipmentSlotId>> = {
  weapon: "secondary",
  secondary: "weapon",
};

export const equipItem = (
  set: EquipmentSet,
  item: { id: number; type: string | null },
  upgrade: ItemUpgrade | undefined,
  typeOf: (itemId: number) => string | null | undefined,
): EquipmentSet => {
  const slot = findEquipmentSlot(item.type);

  if (!slot) return set;

  const otherHand = OTHER_HAND[slot.id];

  const otherId = otherHand ? set.items[otherHand] : undefined;
  const otherType = otherId === undefined ? undefined : typeOf(otherId);

  const fits =
    slot.id === "weapon"
      ? handsFit(item.type, otherType)
      : handsFit(otherType, item.type);

  const kept = otherHand && !fits ? unequipSlot(set, otherHand) : set;

  const nextUpgrade =
    upgrade ??
    (set.items[slot.id] === item.id ? set.upgrades[slot.id] : undefined);

  const upgrades = without(kept.upgrades, slot.id);

  return {
    ...kept,
    items: { ...kept.items, [slot.id]: item.id },
    upgrades:
      nextUpgrade && isCrafted(nextUpgrade)
        ? { ...upgrades, [slot.id]: nextUpgrade }
        : upgrades,
  };
};

export const upgradeSlot = (
  set: EquipmentSet,
  slotId: EquipmentSlotId,
  upgrade: ItemUpgrade,
): EquipmentSet => {
  if (set.items[slotId] === undefined) return set;

  const upgrades = without(set.upgrades, slotId);

  return {
    ...set,
    upgrades: isCrafted(upgrade)
      ? { ...upgrades, [slotId]: upgrade }
      : upgrades,
  };
};

export const rankSkill = (
  set: EquipmentSet,
  skillId: number,
  rank: number,
): EquipmentSet => {
  const skills = without(set.skills, skillId);

  return { ...set, skills: rank > 0 ? { ...skills, [skillId]: rank } : skills };
};

export const EQUIPMENT_SET_PARAM = "set";

export const LEGACY_EQUIPMENT_SET_PARAM = "zestaw";

export const OPPONENT_SET_PARAM = "opponent";

export const LEGACY_OPPONENT_SET_PARAM = "przeciwnik";

export const MAX_CHARACTER_LEVEL = 500;

export const isCharacterLevel = (level: number) =>
  Number.isInteger(level) && level > 0 && level <= MAX_CHARACTER_LEVEL;

const SET_PART = new RegExp(`^([a-z])(\\d{1,12})${ITEM_UPGRADE_PATTERN}$`);

const SKILL_PART = /^(\d{1,5})x(\d{1,2})$/;

export const isProfession = (value: string): value is Profession =>
  PROFESSION_SHORTNAMES.some((profession) => profession === value);

export const encodeEquipmentSet = (set: EquipmentSet) =>
  [
    `${set.profession ?? "-"}${set.level ?? ""}`,
    ...EQUIPMENT_SLOTS.flatMap((slot) => {
      const itemId = set.items[slot.id];
      const upgrade = set.upgrades[slot.id];

      if (itemId === undefined) return [];

      return [`${slot.code}${itemId}${encodeItemUpgrade(upgrade)}`];
    }),
    ...Object.entries(set.skills)
      .filter(([, rank = 0]) => rank > 0)
      .map(([id, rank]) => `${id}x${rank}`),
    ...encodeBattleMastery(set.mastery),
    ...encodeBattleTactics(set.tactics),
  ].join("_");

const isTacticsMarker = (part: string) =>
  isAiFallbackPart(part) || decodeBattleModePart(part) !== null;

export const decodeEquipmentSet = (value: string): EquipmentSet => {
  const [character = "", ...parts] = value.split("_");
  const characterMatch = /^([a-z-])(\d{0,3})$/.exec(character);
  const profession = characterMatch?.[1] ?? "";
  const level = Number(characterMatch?.[2]);

  const items: EquipmentSet["items"] = {};
  const upgrades: EquipmentSet["upgrades"] = {};
  const skills: SkillRanks = {};
  let mastery = EMPTY_BATTLE_MASTERY;
  const rules: TacticRule[] = [];
  const learning = decodeLearningSettings(parts);
  let ai: BattleAi | undefined;

  for (const part of parts) {
    if (isTacticsMarker(part)) continue;

    const decodedAi = decodeBattleAi(part, learning);

    if (decodedAi) {
      ai = decodedAi;
      continue;
    }

    const rule = decodeTacticRule(part);

    if (rule) {
      if (rules.length < TACTIC_RULE_LIMIT) rules.push(rule);
      continue;
    }

    const decodedMastery = decodeBattleMastery(part);

    if (decodedMastery) {
      mastery = decodedMastery;
      continue;
    }

    const skill = SKILL_PART.exec(part);

    if (skill && Number(skill[2]) > 0) {
      skills[Number(skill[1])] = Number(skill[2]);
      continue;
    }

    const match = SET_PART.exec(part);
    const slot = EQUIPMENT_SLOTS.find(({ code }) => code === match?.[1]);

    if (!match || !slot) continue;

    items[slot.id] = Number(match[2]);

    const upgrade = decodeItemUpgrade(match.groups ?? {});

    if (upgrade) upgrades[slot.id] = upgrade;
  }

  const fallback = parts.some(isAiFallbackPart) ? "ai" : "queue";

  const mode = parts.reduce<BattleMode | undefined>(
    (chosen, part) => decodeBattleModePart(part) ?? chosen,
    undefined,
  );

  return {
    profession: isProfession(profession) ? profession : null,
    level: isCharacterLevel(level) ? level : null,
    items,
    upgrades,
    skills,
    mastery,
    tactics: tacticsOf(rules, fallback, mode, ai),
  };
};
