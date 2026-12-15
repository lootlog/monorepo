import { parseItemStatEntries } from "@lootlog/domain/item-stat";
import type { Profession } from "@lootlog/domain/equipment-set";

const NUMERIC_VALUE = /^[+-]?\d+(?:\.\d+)?$/;

const textValue = (value: string | boolean | undefined) =>
  value === undefined || value === true || value === false ? undefined : value;

export const sumItemStats = (stats: ReadonlyArray<string>) => {
  const totals: Partial<Record<string, number>> = {};

  for (const stat of stats) {
    for (const { key, value } of parseItemStatEntries(stat)) {
      const text = textValue(value);

      if (text !== undefined && NUMERIC_VALUE.test(text)) {
        totals[key] = (totals[key] ?? 0) + Number(text);
      }
    }
  }

  return totals;
};

export type ItemRequirementIssue = "profession" | "level";

export const findRequirementIssues = (
  stat: string,
  character: { profession: Profession | null; level: number | null },
): ItemRequirementIssue[] => {
  const stats = parseItemStatEntries(stat);
  const professions = textValue(stats.find(({ key }) => key === "reqp")?.value);
  const level = Number(stats.find(({ key }) => key === "lvl")?.value);

  return [
    character.profession !== null &&
    professions !== undefined &&
    !professions.includes(character.profession)
      ? ("profession" as const)
      : undefined,
    character.level !== null &&
    Number.isFinite(level) &&
    level > character.level
      ? ("level" as const)
      : undefined,
  ].filter((issue) => issue !== undefined);
};
