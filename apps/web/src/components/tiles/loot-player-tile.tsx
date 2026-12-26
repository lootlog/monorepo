import { getMargonemProfileUrl } from "@/constants/margonem";
import { DropdownMenuItem } from "@lootlog/ui/components/dropdown-menu";
import { ExternalLink, ListFilter } from "lucide-react";
import { useTranslation } from "react-i18next";
import { LootTileMenu } from "./loot-tile-menu";
import { PlayerSpriteTile } from "./player-sprite-tile";
import { PlayerTooltipContent } from "./player-tooltip-content";
import type { PlayerTilePlayer } from "./player-tile";

type LootPlayerTileProps = {
  player: PlayerTilePlayer & {
    accountId: number | null;
    characterId: number | null;
  };
  world: string;
  onShowLoots?: () => void;
  className?: string;
};

export const LootPlayerTile = ({
  player,
  world,
  onShowLoots,
  className,
}: LootPlayerTileProps) => {
  const { t } = useTranslation();

  const profileUrl = getMargonemProfileUrl({
    accountId: player.accountId ?? undefined,
    characterId: player.characterId ?? undefined,
    world,
  });

  const details = (
    <PlayerTooltipContent
      name={player.name}
      lvl={player.lvl ?? undefined}
      prof={player.prof ?? undefined}
    />
  );

  return (
    <LootTileMenu
      label={t("loots.list.playerActions.label", { name: player.name })}
      details={<div className="px-2 py-1 text-sm">{details}</div>}
      actions={
        onShowLoots || profileUrl ? (
          <>
            {onShowLoots && (
              <DropdownMenuItem onClick={onShowLoots}>
                <ListFilter className="text-primary" />
                {t("loots.list.playerActions.showLoots")}
              </DropdownMenuItem>
            )}
            {profileUrl && (
              <DropdownMenuItem
                render={
                  <a
                    href={profileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  />
                }
              >
                <ExternalLink />
                {t("loots.list.playerActions.openMargonemProfile")}
              </DropdownMenuItem>
            )}
          </>
        ) : null
      }
    >
      <PlayerSpriteTile icon={player.icon} className={className} />
    </LootTileMenu>
  );
};
