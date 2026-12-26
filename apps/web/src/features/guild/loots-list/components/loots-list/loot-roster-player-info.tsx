import {
  WORKSPACE_LIST_TITLE_CLASS,
  WORKSPACE_LIST_META_CLASS,
} from "@lootlog/ui/lib/list-tile";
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
    <div className="flex min-w-0 items-center gap-3">
      <LootPlayerTile player={player} world={world} onShowLoots={onShowLoots} />
      <div className="min-w-0">
        <p className={WORKSPACE_LIST_TITLE_CLASS}>{player.name}</p>
        {detail && <p className={WORKSPACE_LIST_META_CLASS}>{detail}</p>}
      </div>
    </div>
  );
};
