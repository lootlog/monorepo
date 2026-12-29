import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@lootlog/ui/components/tooltip";
import type { FC } from "react";
import { MARGONEM_CDN_CHARACTERS_URL } from "@lootlog/domain/margonem-cdn";
import { PlayerSpriteTile } from "@/components/tiles/player-sprite-tile";
import { PlayerTooltipContent } from "@/components/tiles/player-tooltip-content";

type PlayerTileProps = {
  player: {
    lvl?: number;
    prof?: string;
    name?: string;
    icon?: string;
  };
  className?: string;
  cdnBaseUrl?: string;
};

export const PlayerTile: FC<PlayerTileProps> = ({
  player: { lvl, prof, name, icon },
  className = "",
  cdnBaseUrl = MARGONEM_CDN_CHARACTERS_URL,
}) => {
  return (
    <Tooltip>
      <TooltipTrigger
        render=<PlayerSpriteTile
          icon={icon}
          className={className}
          cdnBaseUrl={cdnBaseUrl}
          wrapperClassName="relative ring-0 outline-none"
          tileClassName="bg-transparent transition-none hover:bg-transparent"
        />
      />
      <TooltipContent>
        <PlayerTooltipContent name={name} lvl={lvl} prof={prof} />
      </TooltipContent>
    </Tooltip>
  );
};
