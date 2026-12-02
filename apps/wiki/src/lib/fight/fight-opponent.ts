import {
  decodeEquipmentSet,
  EMPTY_EQUIPMENT_SET,
  encodeEquipmentSet,
  LEGACY_OPPONENT_SET_PARAM,
  OPPONENT_SET_PARAM,
} from "@lootlog/domain/equipment-set";

export const STORED_OPPONENT = {
  storageKey: "lootlog-wiki-fight-opponent",
  params: [OPPONENT_SET_PARAM, LEGACY_OPPONENT_SET_PARAM],
  encode: encodeEquipmentSet,
  decode: decodeEquipmentSet,
  empty: EMPTY_EQUIPMENT_SET,
};
