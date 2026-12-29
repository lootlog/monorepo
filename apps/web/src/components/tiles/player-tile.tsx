import { getMargonemProfileUrl } from "@/constants/margonem";
import { MARGONEM_CDN_CHARACTERS_URL } from "@lootlog/domain/margonem-cdn";
import { Button } from "@lootlog/ui/components/button";
import { IdentityPopover } from "./identity-popover";
import { cn } from "cn";
import { ExternalLink } from "lucide-react";
import type { FC } from "react";
import { useTranslation } from "react-i18next";
import { PlayerSpriteTile } from "./player-sprite-tile";
import { PlayerTooltipContent } from "./player-tooltip-content";

export type PlayerTilePlayer = {
  id?: string | number;
  name?: string;
  lvl?: number | null;
  prof?: string | null;
  icon?: string | null;
};

type PlayerTileProps = {
  player: PlayerTilePlayer;
  idx?: number;
  color?: string;
  className?: string;
  accountId?: number;
  characterId?: number;
  world?: string;
  size?: "default" | "compact";
};

export const PlayerTile: FC<PlayerTileProps> = ({
  player: { lvl, prof, name, icon },
  idx,
  color,
  className = "",
  accountId,
  characterId,
  world,
  size = "default",
}) => {
  const { t } = useTranslation();

  const profileUrl = getMargonemProfileUrl({
    accountId,
    characterId,
    world,
  });

  const details = (
    <PlayerTooltipContent
      name={name}
      lvl={lvl ?? undefined}
      prof={prof ?? undefined}
    />
  );

  return (
    <IdentityPopover
      label={t("loots.list.playerActions.label", { name })}
      className={
        size === "compact" ? "relative h-9 w-6 shrink-0 rounded-sm" : undefined
      }
      details={details}
      actions={
        profileUrl && (
          <Button
            variant="ghost"
            className="justify-start gap-2 px-2 text-sm font-medium"
            render={
              <a href={profileUrl} target="_blank" rel="noopener noreferrer" />
            }
          >
            <ExternalLink className="size-4 text-muted-foreground" />
            {t("loots.list.playerActions.openMargonemProfile")}
          </Button>
        )
      }
    >
      <PlayerSpriteTile
        icon={icon}
        idx={idx}
        color={color}
        className={cn(
          size === "compact" &&
            "absolute top-0 left-0 origin-top-left scale-75",
          className,
        )}
        cdnBaseUrl={MARGONEM_CDN_CHARACTERS_URL}
      />
    </IdentityPopover>
  );
};
