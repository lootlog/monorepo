import {
  EMPTY_EQUIPMENT_SET,
  type EquipmentSet,
  encodeEquipmentSet,
} from "@lootlog/domain/equipment-set";
import { type FightSide, RIVAL_SIDE } from "@/lib/fight/fight-run";
import type { BuildRival, BuildSettings } from "./build-run";

type BuildSearchSubject = {
  readonly side: FightSide;
  readonly against: BuildRival;
  readonly sets: Record<FightSide, EquipmentSet>;
  readonly settings: BuildSettings;
};

export const rivalSetOf = ({ side, against, sets }: BuildSearchSubject) =>
  against === "references" ? EMPTY_EQUIPMENT_SET : sets[RIVAL_SIDE[side]];

export const buildSearchInputs = (subject: BuildSearchSubject) =>
  [
    subject.side,
    subject.against,
    encodeEquipmentSet(subject.sets[subject.side]),
    encodeEquipmentSet(rivalSetOf(subject)),
    JSON.stringify(subject.settings),
  ].join("|");
