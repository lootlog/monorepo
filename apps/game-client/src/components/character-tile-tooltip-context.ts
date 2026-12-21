import type { TooltipHandle } from "@/components/ui/primitives/tooltip-handle";
import type { MargonemCharacter } from "@/api/characters.api";
import { createContext } from "react";

export type CharacterTileCharacter = Pick<
  MargonemCharacter,
  "icon" | "nick" | "lvl" | "prof"
>;

export const CharacterTileTooltipContext =
  createContext<TooltipHandle<CharacterTileCharacter> | null>(null);
