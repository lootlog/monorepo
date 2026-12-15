import {
  EMPTY_EQUIPMENT_SET,
  type EquipmentSet,
  encodeEquipmentSet,
} from "@lootlog/domain/equipment-set";
import { textSeed } from "@/lib/fight/fight-random";
import { type FightSide, RIVAL_SIDE } from "@/lib/fight/fight-run";
import type { BuildRival } from "./build-run";
import type { BuildSettings } from "./build-settings";

type BuildSearchSubject = {
  readonly side: FightSide;
  readonly against: BuildRival;
  readonly sets: Record<FightSide, EquipmentSet>;
  readonly settings: BuildSettings;
};

export const rivalSetOf = ({ side, against, sets }: BuildSearchSubject) =>
  against === "references" ? EMPTY_EQUIPMENT_SET : sets[RIVAL_SIDE[side]];

const buildSearchMatchup = (subject: BuildSearchSubject) =>
  [
    subject.side,
    subject.against,
    encodeEquipmentSet(subject.sets[subject.side]),
    encodeEquipmentSet(rivalSetOf(subject)),
  ].join("|");

export const buildSearchInputs = (subject: BuildSearchSubject) =>
  `${buildSearchMatchup(subject)}|${JSON.stringify(subject.settings)}`;

export const buildSearchSeed = (subject: BuildSearchSubject) =>
  textSeed(buildSearchMatchup(subject));
