import type { ProfessionShortname as Profession } from "./profession.js";

export type EquipmentSlotId =
  | "blessing"
  | "helmet"
  | "ring"
  | "necklace"
  | "gloves"
  | "weapon"
  | "armor"
  | "secondary"
  | "boots";

export type EquipmentSlot = {
  id: EquipmentSlotId;
  code: string;
  types: readonly string[];
};

export const EQUIPMENT_SLOTS: readonly EquipmentSlot[] = [
  {
    id: "blessing",
    code: "l",
    types: ["BLESS"],
  },
  {
    id: "helmet",
    code: "h",
    types: ["HELMET"],
  },
  {
    id: "ring",
    code: "r",
    types: ["RING"],
  },
  {
    id: "necklace",
    code: "n",
    types: ["NECKLACE"],
  },
  {
    id: "gloves",
    code: "g",
    types: ["GLOVES"],
  },
  {
    id: "weapon",
    code: "w",
    types: [
      "ONE_HAND_WEAPON",
      "TWO_HAND_WEAPON",
      "ONE_AND_HALF_HAND_WEAPON",
      "DISTANCE_WEAPON",
      "WAND_WEAPON",
    ],
  },
  {
    id: "armor",
    code: "a",
    types: ["ARMOR"],
  },
  {
    id: "secondary",
    code: "s",
    types: ["SHIELD", "HELP_WEAPON", "ORB_WEAPON", "QUIVER"],
  },
  {
    id: "boots",
    code: "b",
    types: ["BOOTS"],
  },
];

export const findEquipmentSlot = (type: string | null | undefined) =>
  EQUIPMENT_SLOTS.find(
    (slot) => type !== null && type !== undefined && slot.types.includes(type),
  );

export const findEquipmentSlotById = (id: string) =>
  EQUIPMENT_SLOTS.find((slot) => slot.id === id);

const SECONDARY_TYPES_BY_WEAPON = new Map<string, readonly string[]>([
  ["ONE_HAND_WEAPON", ["SHIELD", "HELP_WEAPON"]],
  ["ONE_AND_HALF_HAND_WEAPON", ["SHIELD"]],
  ["TWO_HAND_WEAPON", []],
  ["DISTANCE_WEAPON", ["QUIVER"]],
  ["WAND_WEAPON", ["ORB_WEAPON"]],
]);

type ItemTypeName = string | null | undefined;

const secondaryTypesBeside = (weaponType: ItemTypeName) =>
  weaponType === null || weaponType === undefined
    ? undefined
    : SECONDARY_TYPES_BY_WEAPON.get(weaponType);

const MELEE_WEAPON_TYPES = [
  "ONE_HAND_WEAPON",
  "TWO_HAND_WEAPON",
  "ONE_AND_HALF_HAND_WEAPON",
] as const;

const PROFESSION_WEAPON_TYPES: Record<Profession, readonly string[]> = {
  w: MELEE_WEAPON_TYPES,
  p: MELEE_WEAPON_TYPES,
  b: ["ONE_HAND_WEAPON"],
  m: ["WAND_WEAPON"],
  h: ["DISTANCE_WEAPON"],
  t: ["DISTANCE_WEAPON"],
};

export const fittingSecondaryTypes = (
  weaponType: ItemTypeName,
  profession: Profession | null,
) => {
  if (weaponType !== null && weaponType !== undefined) {
    return secondaryTypesBeside(weaponType);
  }

  if (profession === null) return undefined;

  return [
    ...new Set(
      PROFESSION_WEAPON_TYPES[profession].flatMap(
        (type) => secondaryTypesBeside(type) ?? [],
      ),
    ),
  ];
};

export const weaponTakesBothHands = (weaponType: ItemTypeName) =>
  secondaryTypesBeside(weaponType)?.length === 0;

export const handsFit = (
  weaponType: ItemTypeName,
  secondaryType: ItemTypeName,
) =>
  secondaryType === null ||
  secondaryType === undefined ||
  (secondaryTypesBeside(weaponType)?.includes(secondaryType) ?? true);

export const slotTypes = (id: string): readonly string[] =>
  findEquipmentSlotById(id)?.types ?? [];
