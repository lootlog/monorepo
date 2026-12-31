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

const PROFILE_PATH = /^\/profile\/view,[1-9]\d{0,9}\/?$/i;

const CHARACTER_FRAGMENT = /^#char_([1-9]\d{0,9}),([a-z0-9]{1,32})$/i;

export const parseMargonemProfileLink = (
  text: string,
): MargonemProfileLink | null => {
  const link = text.trim();
  const url = URL.parse(link) ?? URL.parse(`https://${link}`);

  if (
    !url ||
    (url.protocol !== "https:" && url.protocol !== "http:") ||
    (url.hostname !== "margonem.pl" &&
      !url.hostname.endsWith(".margonem.pl")) ||
    !PROFILE_PATH.test(url.pathname)
  )
    return null;

  if (!/^#char_/i.test(url.hash)) return { kind: "account" };

  const [, id, world] = CHARACTER_FRAGMENT.exec(url.hash) ?? [];

  if (!id || !world) return null;

  return {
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
