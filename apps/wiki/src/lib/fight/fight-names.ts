import { Option, Schema } from "effect";
import { useSyncExternalStore } from "react";
import { EQUIPMENT_SET_NAME_MAX_LENGTH } from "@lootlog/schema/equipment-sets";
import { t } from "@/i18n/messages";
import type { FightSide } from "./fight-run";

const STORAGE_KEY = "lootlog-wiki-fight-names";

type FighterNames = Record<FightSide, string>;

const NO_CUSTOM_NAMES = "{}";

const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  window.addEventListener("storage", listener);

  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
};

const readStored = () => {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? NO_CUSTOM_NAMES;
  } catch {
    return NO_CUSTOM_NAMES;
  }
};

const decodeCustomNames = Schema.decodeUnknownOption(
  Schema.fromJsonString(
    Schema.Struct({
      mine: Schema.optionalKey(Schema.String),
      opponent: Schema.optionalKey(Schema.String),
    }),
  ),
);

const parseCustomNames = (stored: string): Partial<FighterNames> =>
  Option.getOrElse(decodeCustomNames(stored), () => ({}));

export const DEFAULT_FIGHTER_NAMES = {
  mine: "fightPage.myName",
  opponent: "fightPage.opponentName",
} as const satisfies Record<FightSide, string>;

export const renameFighter = (side: FightSide, name: string) => {
  const custom = parseCustomNames(readStored());
  const trimmed = name.trim().slice(0, EQUIPMENT_SET_NAME_MAX_LENGTH);
  const { [side]: _previous, ...others } = custom;

  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(trimmed === "" ? others : { ...others, [side]: trimmed }),
    );
  } catch {}

  for (const listener of listeners) listener();
};

export const useCustomFighterNames = () =>
  parseCustomNames(
    useSyncExternalStore(subscribe, readStored, () => NO_CUSTOM_NAMES),
  );

export const useFighterNames = (): FighterNames => {
  const custom = useCustomFighterNames();

  return {
    mine: custom.mine ?? t(DEFAULT_FIGHTER_NAMES.mine),
    opponent: custom.opponent ?? t(DEFAULT_FIGHTER_NAMES.opponent),
  };
};
