export const NORMAL_ATTACK = -1;

export const STEP_FORWARD = -2;

export const BATTLE_MASTERY_SLOTS = 20;

export type BattleMastery = {
  actions: readonly number[];
  repeat: boolean;
};

export const EMPTY_BATTLE_MASTERY: BattleMastery = {
  actions: [],
  repeat: false,
};

export const queueMasteryAction = (
  mastery: BattleMastery,
  action: number,
): BattleMastery =>
  mastery.actions.length >= BATTLE_MASTERY_SLOTS
    ? mastery
    : { ...mastery, actions: [...mastery.actions, action] };

export const removeMasteryAction = (
  mastery: BattleMastery,
  index: number,
): BattleMastery => ({
  ...mastery,
  actions: mastery.actions.filter((_, position) => position !== index),
});

export const movedEntries = <Entry>(
  entries: readonly Entry[],
  from: number,
  to: number,
): readonly Entry[] | null => {
  const moved = entries[from];

  if (moved === undefined || to < 0 || to >= entries.length) return null;

  const result = entries.filter((_, index) => index !== from);

  result.splice(to, 0, moved);

  return result;
};

export const moveMasteryAction = (
  mastery: BattleMastery,
  from: number,
  to: number,
): BattleMastery => {
  const actions = movedEntries(mastery.actions, from, to);

  return actions ? { ...mastery, actions } : mastery;
};

const MASTERY_PART = /^mb(r?)((?:a|s|\d{1,5})(?:\.(?:a|s|\d{1,5})){0,19})?$/;

export const ACTION_CODES: ReadonlyMap<number, string> = new Map([
  [NORMAL_ATTACK, "a"],
  [STEP_FORWARD, "s"],
]);

export const CODED_ACTIONS: ReadonlyMap<string, number> = new Map(
  [...ACTION_CODES].map(([action, code]) => [code, action]),
);

export const encodeBattleMastery = ({ actions, repeat }: BattleMastery) =>
  actions.length === 0 && !repeat
    ? []
    : [
        `mb${repeat ? "r" : ""}${actions
          .map((action) => ACTION_CODES.get(action) ?? action)
          .join(".")}`,
      ];

export const decodeBattleMastery = (part: string): BattleMastery | null => {
  const match = MASTERY_PART.exec(part);

  if (!match) return null;

  return {
    repeat: match[1] === "r",
    actions: (match[2]?.split(".") ?? []).map(
      (code) => CODED_ACTIONS.get(code) ?? Number(code),
    ),
  };
};
