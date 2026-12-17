import type { RuntimeGameSnapshot } from "@/lib/margonem-runtime/runtime.types";

export const getCharacterFilterScopeKey = (
  game: RuntimeGameSnapshot | null,
  viewedWorld: string | undefined,
): string | null => {
  const parts = [
    game?.world,
    game?.hero.accountId,
    game?.hero.characterId,
    viewedWorld,
  ];

  if (
    parts.some(
      (part) =>
        !part?.trim() ||
        part === "unknown" ||
        part === "undefined" ||
        part === "null",
    )
  ) {
    return null;
  }

  return JSON.stringify(parts);
};

export const getCharacterFilterKey = (
  scopeKey: string,
  settingsKey: string,
): string => JSON.stringify([scopeKey, settingsKey]);
