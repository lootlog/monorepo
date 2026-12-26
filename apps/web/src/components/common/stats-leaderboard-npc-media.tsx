import type { NpcTileNpc } from "@/components/tiles/npc-tile-data";
import { NpcTile } from "@/components/tiles/npc-tile";

type StatsLeaderboardNpcMediaProps = {
  npc: NpcTileNpc;
  passive?: boolean;
};

export function StatsLeaderboardNpcMedia({
  npc,
  passive,
}: StatsLeaderboardNpcMediaProps) {
  return (
    <span className="w-8 shrink-0">
      <NpcTile
        passive={passive}
        className="h-9"
        imageClassName="max-h-9"
        npc={npc}
      />
    </span>
  );
}
