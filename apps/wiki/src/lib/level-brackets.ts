export type LevelPreset = {
  label: string;
  hint?: string;
  min: number;
  max: number | undefined;
};

const ITEM_LEVEL_WINDOWS = [
  { level: 43, min: 25 },
  { level: 64, min: 40 },
  { level: 83, min: 55 },
  { level: 114, min: 80 },
  { level: 144, min: 105 },
  { level: 167, min: 130 },
  { level: 190, min: 150 },
  { level: 217, min: 170 },
  { level: 244, min: 190 },
  { level: 271, min: 200 },
  { level: 300, min: 240 },
] as const;

export const findItemLevelWindow = (
  min: number | undefined,
  max: number | undefined,
) =>
  ITEM_LEVEL_WINDOWS.find(
    (window) => window.min === min && window.level === max,
  );

export const itemLevelPresets = (
  hintOf: (window: { level: number; min: number }) => string,
): LevelPreset[] =>
  ITEM_LEVEL_WINDOWS.map((window) => ({
    label: String(window.level),
    hint: hintOf(window),
    min: window.min,
    max: window.level,
  }));

export const evenLevelPresets = (
  labelOf: (range: { min: number; max: number | undefined }) => string,
): LevelPreset[] =>
  [
    { min: 1, max: 49 },
    { min: 50, max: 99 },
    { min: 100, max: 149 },
    { min: 150, max: 199 },
    { min: 200, max: 249 },
    { min: 250, max: undefined },
  ].map((range) => ({ ...range, label: labelOf(range) }));
