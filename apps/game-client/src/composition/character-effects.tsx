import { useCharacterAuras } from "@/features/character-auras/hooks/use-character-auras";
import { useWrappedTitles } from "@/features/wrapped-titles/use-wrapped-titles";

export const CharacterEffects = () => {
  useCharacterAuras();
  useWrappedTitles();

  return null;
};
