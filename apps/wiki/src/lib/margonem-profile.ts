import { Schema } from "effect";
import {
  EMPTY_EQUIPMENT_SET,
  type EquipmentSet,
  type Profession,
} from "@lootlog/domain/equipment-set";
import { itemStatValue } from "@lootlog/domain/item-stat";
import { PROFESSION_SHORTNAMES } from "@lootlog/domain/profession";
import { type WornItem, wornEquipment } from "@lootlog/domain/worn-equipment";

export type ProfileCharacter = {
  id: number;
  world: string;
};

export type MargonemProfileLink =
  | { kind: "character"; character: ProfileCharacter }
  | { kind: "account" };

const PROFILE_LINK =
  /margonem\.pl\/profile\/view,\d{1,10}(?:[^#\s]*#char_(\d{1,10}),([a-z0-9]{1,32}))?/i;

export const parseMargonemProfileLink = (
  text: string,
): MargonemProfileLink | null => {
  const match = PROFILE_LINK.exec(text.trim());

  if (!match) return null;

  const [, id, world] = match;

  return id === undefined || world === undefined
    ? { kind: "account" }
    : {
        kind: "character",
        character: { id: Number(id), world: world.toLowerCase() },
      };
};

export const characterEquipmentUrl = ({ id, world }: ProfileCharacter) =>
  `https://staticinfo.margonem.pl/mec/${world}/${id % 128}/${id}.json`;

export const WornItems = Schema.Record(
  Schema.String,
  Schema.Struct({ tpl: Schema.Int, cl: Schema.Int, stat: Schema.String }),
);

export const wornProfession = (
  worn: readonly WornItem[],
): Profession | null => {
  const allowed = worn.flatMap(({ stat }) => {
    const professions = itemStatValue(stat, "reqp");

    return professions ? [professions] : [];
  });

  const shared = PROFESSION_SHORTNAMES.filter((profession) =>
    allowed.every((professions) => professions.includes(profession)),
  );

  return allowed.length > 0 && shared.length === 1 ? (shared[0] ?? null) : null;
};

export const importedEquipmentSet = (
  level: number | null,
  worn: readonly WornItem[],
  baseLevelOf: (tpl: number) => number | undefined,
): EquipmentSet => ({
  ...EMPTY_EQUIPMENT_SET,
  profession: wornProfession(worn),
  level,
  ...wornEquipment(worn, baseLevelOf),
});
