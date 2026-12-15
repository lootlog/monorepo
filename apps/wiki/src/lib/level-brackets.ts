import { t } from "@/i18n/messages";

export type LevelPreset = {
  label: string;
  hint?: string;
  min: number;
  max: number | undefined;
};

const LEVEL_WINDOWS = [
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

const findLevelWindow = (min: number | undefined, max: number | undefined) =>
  LEVEL_WINDOWS.find((window) => window.min === min && window.level === max);

export const levelRangeChipLabel = (
  minLevel: number | undefined,
  maxLevel: number | undefined,
) => {
  const window = findLevelWindow(minLevel, maxLevel);

  return window
    ? t("filters.levelWindowChip", { level: window.level })
    : t("filters.levelChip", { min: minLevel ?? 1, max: maxLevel ?? "∞" });
};

export const levelWindowPresets = (
  hintOf: (window: { level: number; min: number }) => string,
): LevelPreset[] =>
  LEVEL_WINDOWS.map((window) => ({
    label: String(window.level),
    hint: hintOf(window),
    min: window.min,
    max: window.level,
  }));
