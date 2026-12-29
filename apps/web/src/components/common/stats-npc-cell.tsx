import type { NpcTileNpc } from "@/components/tiles/npc-tile-data";
import { NpcTile } from "@/components/tiles/npc-tile";
import type { ReactNode } from "react";

type StatsNpcCellProps = {
  npc: NpcTileNpc;
  passive?: boolean;
  name: ReactNode;
  subtitle: ReactNode;
};

export const StatsNpcCell = ({
  npc,
  name,
  subtitle,
  passive,
}: StatsNpcCellProps) => (
  <span className="flex min-w-0 items-center gap-3">
    {npc.icon && (
      <span className="w-8 shrink-0">
        <NpcTile passive={passive} npc={npc} />
      </span>
    )}
    <span className="flex min-w-0 flex-col whitespace-normal">
      <span className="wrap-anywhere text-sm font-medium leading-tight">
        {name}
      </span>
      <span className="wrap-anywhere text-xs text-muted-foreground">
        {subtitle}
      </span>
    </span>
  </span>
);
