import { createTooltipHandle } from "@/components/ui/primitives/tooltip-handle";
import { Tooltip, TooltipContent } from "@/components/ui/tooltip";
import { useState, type ReactNode } from "react";
import { CharacterTileTooltipContent } from "./character-tile-tooltip-content";
import {
  CharacterTileTooltipContext,
  type CharacterTileCharacter,
} from "./character-tile-tooltip-context";

type SharedCharacterTileTooltipProps = {
  children: ReactNode;
};

export const SharedCharacterTileTooltip = ({
  children,
}: SharedCharacterTileTooltipProps) => {
  const [handle] = useState(() =>
    createTooltipHandle<CharacterTileCharacter>(),
  );

  return (
    <CharacterTileTooltipContext.Provider value={handle}>
      {children}

      <Tooltip handle={handle}>
        {({ payload }) =>
          payload ? (
            <TooltipContent>
              <CharacterTileTooltipContent character={payload} />
            </TooltipContent>
          ) : null
        }
      </Tooltip>
    </CharacterTileTooltipContext.Provider>
  );
};
