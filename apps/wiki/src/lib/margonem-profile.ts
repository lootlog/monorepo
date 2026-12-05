import { Schema } from "effect";
import {
  EMPTY_EQUIPMENT_SET,
  type EquipmentSet,
  isCharacterLevel,
  isProfession,
  type Profession,
} from "@lootlog/domain/equipment-set";
import { PROFESSION_SHORTNAMES } from "@lootlog/domain/profession";
import { type WornItem, wornEquipment } from "@lootlog/domain/worn-equipment";

export type MargonemProfileLink = {
  accountId: number;
  characterId: number | null;
};

export type ProfileCharacter = {
  id: number;
  nick: string;
  level: number;
  profession: Profession;
  world: string;
};

const PROFILE_LINK =
  /margonem\.pl\/profile\/view,(\d{1,10})(?:[^#\s]*#char_(\d{1,10}),[a-z0-9]+)?/i;

export const parseMargonemProfileLink = (
  text: string,
): MargonemProfileLink | null => {
  const match = PROFILE_LINK.exec(text.trim());

  if (!match) return null;

  return {
    accountId: Number(match[1]),
    characterId: match[2] === undefined ? null : Number(match[2]),
  };
};

export const margonemProfileUrl = (accountId: number) =>
  `https://www.margonem.pl/profile/view,${accountId}`;

const HTML_ENTITIES = new Map([
  ["amp", "&"],
  ["quot", '"'],
  ["apos", "'"],
  ["lt", "<"],
  ["gt", ">"],
  ["nbsp", " "],
]);

const decodeHtml = (value: string) =>
  value.replaceAll(/&(#x?[\da-f]+|[a-z]+);/gi, (entity, name: string) => {
    if (!name.startsWith("#")) return HTML_ENTITIES.get(name) ?? entity;

    const code = name.startsWith("#x")
      ? Number.parseInt(name.slice(2), 16)
      : Number(name.slice(1));

    return Number.isSafeInteger(code) && code > 0 && code <= 0x10ffff
      ? String.fromCodePoint(code)
      : entity;
  });

const attribute = (tag: string, name: string) => {
  const match = new RegExp(`\\s${name}="([^"]*)"`).exec(tag);

  return match?.[1] === undefined ? undefined : decodeHtml(match[1]);
};

const hiddenInput = (row: string, className: string) => {
  const input = new RegExp(`<input[^>]*class="${className}"[^>]*>`).exec(row);

  return input ? attribute(input[0], "value") : undefined;
};

const WORLD = /^[a-z0-9]{1,32}$/;

const profileCharacter = (row: string): ProfileCharacter | null => {
  const tag = /^<li[^>]*>/.exec(row)?.[0] ?? "";
  const id = Number(attribute(tag, "data-id"));
  const level = Number(attribute(tag, "data-lvl"));
  const nick = attribute(tag, "data-nick")?.trim() ?? "";
  const world = attribute(tag, "data-world")?.replace(/^#/, "") ?? "";
  const profession = hiddenInput(row, "chprof") ?? "";

  if (
    !Number.isSafeInteger(id) ||
    id <= 0 ||
    !isCharacterLevel(level) ||
    nick === "" ||
    !WORLD.test(world) ||
    !isProfession(profession)
  ) {
    return null;
  }

  return { id, nick, level, profession, world };
};

export const parseProfileCharacters = (html: string): ProfileCharacter[] =>
  [
    ...html.matchAll(/<li[^>]*class="char-row[^"]*"[^>]*>[\s\S]*?<\/li>/g),
  ].flatMap(([row]) => profileCharacter(row) ?? []);

export const ProfileCharacters = Schema.Array(
  Schema.Struct({
    id: Schema.Int,
    nick: Schema.String,
    level: Schema.Int,
    profession: Schema.Literals(PROFESSION_SHORTNAMES),
    world: Schema.String.check(Schema.isPattern(WORLD)),
  }),
);

export const characterEquipmentUrl = ({
  id,
  world,
}: Pick<ProfileCharacter, "id" | "world">) =>
  `https://mec.garmory-cdn.cloud/pl/${world}/${id % 128}/${id}.json`;

export const WornItems = Schema.Record(
  Schema.String,
  Schema.Struct({ tpl: Schema.Int, cl: Schema.Int, stat: Schema.String }),
);

export const importedEquipmentSet = (
  character: Pick<ProfileCharacter, "profession" | "level">,
  worn: readonly WornItem[],
  baseLevelOf: (tpl: number) => number | undefined,
): EquipmentSet => ({
  ...EMPTY_EQUIPMENT_SET,
  profession: character.profession,
  level: character.level,
  ...wornEquipment(worn, baseLevelOf),
});
