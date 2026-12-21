import {
  EMPTY_EQUIPMENT_SET,
  type EquipmentSet,
  encodeEquipmentSet,
} from "@lootlog/domain/equipment-set";
import { textSeed } from "@/lib/fight/fight-random";
import { type FightSide, RIVAL_SIDE } from "@/lib/fight/fight-run";
import type { BuildRival } from "./build-run";
import { hasOpponentCounts, type BuildSettings } from "./build-settings";

type BuildSearchSubject = {
  readonly side: FightSide;
  readonly against: BuildRival;
  readonly sets: Record<FightSide, EquipmentSet>;
  readonly settings: BuildSettings;
};

export const rivalSetOf = ({ side, against, sets }: BuildSearchSubject) =>
  against === "references" ? EMPTY_EQUIPMENT_SET : sets[RIVAL_SIDE[side]];

export const startingBuild = (
  set: EquipmentSet,
  settings: BuildSettings,
): EquipmentSet =>
  settings.startFromScratch
    ? { ...EMPTY_EQUIPMENT_SET, profession: set.profession, level: set.level }
    : set;

const buildSearchMatchup = (subject: BuildSearchSubject) =>
  [
    subject.side,
    subject.against,
    encodeEquipmentSet(
      startingBuild(subject.sets[subject.side], subject.settings),
    ),
    encodeEquipmentSet(rivalSetOf(subject)),
  ].join("|");

export const buildSearchInputs = (subject: BuildSearchSubject) => {
  const { opponentCounts, ...settings } = subject.settings;

  const inputs =
    subject.against === "references" && hasOpponentCounts(opponentCounts)
      ? { ...settings, opponentCounts }
      : settings;

  return `${buildSearchMatchup(subject)}|${JSON.stringify(inputs)}`;
};

export const buildSearchSeed = (subject: BuildSearchSubject) =>
  textSeed(buildSearchMatchup(subject));
