import { maxBy } from "es-toolkit";
import {
  decodeEquipmentSet,
  type EquipmentSet,
  type Profession,
} from "@lootlog/domain/equipment-set";
import { PROFESSION_SHORTNAMES } from "@lootlog/domain/profession";
import builds from "./reference-builds.json";

type ReferenceLeague = Partial<Record<Profession, string>>;

const LEAGUES: Readonly<Record<string, ReferenceLeague>> = builds;

export const REFERENCE_LEVELS = Object.keys(LEAGUES).map(Number);

export const referenceLevel = (level: number | null) =>
  level === null
    ? undefined
    : maxBy(
        REFERENCE_LEVELS.filter((reference) => reference <= level),
        (reference) => reference,
      );

export const referenceBuild = (
  profession: Profession,
  level: number | null,
): EquipmentSet | null => {
  const encoded = LEAGUES[referenceLevel(level) ?? Number.NaN]?.[profession];

  return encoded === undefined ? null : decodeEquipmentSet(encoded);
};

export const referenceRoster = (level: number | null): EquipmentSet[] =>
  PROFESSION_SHORTNAMES.flatMap(
    (profession) => referenceBuild(profession, level) ?? [],
  );
