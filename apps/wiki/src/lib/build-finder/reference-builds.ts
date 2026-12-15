import { maxBy } from "es-toolkit";
import {
  decodeEquipmentSet,
  type EquipmentSet,
  type Profession,
} from "@lootlog/domain/equipment-set";
import { PROFESSION_SHORTNAMES } from "@lootlog/domain/profession";
import builds from "./reference-builds.json";
import {
  REFERENCE_ARCHETYPES,
  type ReferenceArchetypeId,
} from "./reference-archetypes";

export type ReferenceBuild = {
  readonly archetype: ReferenceArchetypeId | null;
  readonly set: EquipmentSet;
};

const LEAGUES: Readonly<Record<string, Readonly<Record<string, string>>>> =
  builds;

const REFERENCE_KEYS: readonly {
  readonly key: string;
  readonly archetype: ReferenceArchetypeId | null;
}[] = PROFESSION_SHORTNAMES.flatMap((profession) => [
  { key: profession, archetype: null },
  ...REFERENCE_ARCHETYPES.filter(
    (archetype) => archetype.profession === profession,
  ).map(({ id }) => ({ key: id, archetype: id })),
]);

export const isReferenceKey = (key: string) =>
  REFERENCE_KEYS.some((known) => known.key === key);

export const REFERENCE_LEVELS = Object.keys(LEAGUES).map(Number);

export const referenceLevel = (level: number | null) =>
  level === null
    ? undefined
    : maxBy(
        REFERENCE_LEVELS.filter((reference) => reference <= level),
        (reference) => reference,
      );

export const referenceRoster = (level: number | null): ReferenceBuild[] => {
  const league = LEAGUES[referenceLevel(level) ?? Number.NaN] ?? {};

  return REFERENCE_KEYS.flatMap(({ key, archetype }) => {
    const encoded = league[key];

    return encoded === undefined
      ? []
      : [{ archetype, set: decodeEquipmentSet(encoded) }];
  });
};

export const referenceBuilds = (
  profession: Profession,
  level: number | null,
): ReferenceBuild[] =>
  referenceRoster(level).filter(({ set }) => set.profession === profession);
