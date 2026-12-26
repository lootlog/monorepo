import { LootPlayerTile } from "@/components/tiles/loot-player-tile";
import { useTranslation } from "react-i18next";
import type { LootRosterPlayer } from "./build-loot-roster";
import { formatRosterPlayerDetail } from "./format-roster-player-detail";

export const LootRosterPlayerInfo = ({
  player,
  world,
  onShowLoots,
}: {
  player: LootRosterPlayer;
  world: string;
  onShowLoots?: () => void;
}) => {
  const { t } = useTranslation();
  const detail = formatRosterPlayerDetail(t, player);

  return (
    <div className="flex min-w-0 items-center gap-2 @md:gap-3">
      <LootPlayerTile player={player} world={world} onShowLoots={onShowLoots} />
      <div className="min-w-0">
        <p className="wrap-anywhere text-sm font-medium leading-tight">
          {player.name}
        </p>
        {detail && (
          <p className="mt-0.5 text-xs leading-tight text-muted-foreground">
            {detail}
          </p>
        )}
      </div>
    </div>
  );
};
