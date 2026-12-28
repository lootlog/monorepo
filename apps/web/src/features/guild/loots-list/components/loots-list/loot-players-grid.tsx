import { LootRosterPlayerInfo } from "./loot-roster-player-info";
import type { WatchedItemScope } from "@/lib/user-notifications/watched-item-scope";
import {
  LIST_GROUP_HEADING_CLASS,
  LIST_TILE_INSET_CLASS,
} from "@lootlog/ui/lib/list-tile";
import { cn } from "cn";
import type { LootRosterPlayer } from "./build-loot-roster";

export const LootPlayersGrid = ({
  title,
  players,
  watchContext,
  showLootsFor,
  muted = false,
}: {
  title: string;
  players: LootRosterPlayer[];
  watchContext: WatchedItemScope;
  showLootsFor: (playerName: string) => (() => void) | undefined;
  muted?: boolean;
}) => {
  if (players.length === 0) return null;

  return (
    <div className="@container border-t border-sidebar-border">
      <h3
        className={cn(
          LIST_GROUP_HEADING_CLASS,
          "bg-muted/20",
          LIST_TILE_INSET_CLASS,
        )}
      >
        {title}
      </h3>
      <ul
        className={cn(
          "grid grid-cols-1 gap-x-4 gap-y-2 py-2.5 @[22rem]:grid-cols-2 @2xl:grid-cols-3",
          LIST_TILE_INSET_CLASS,
        )}
      >
        {players.map((player) => (
          <li
            key={player.key}
            className={cn("min-w-0", muted && "text-muted-foreground")}
          >
            <LootRosterPlayerInfo
              player={player}
              world={watchContext.world}
              onShowLoots={showLootsFor(player.name)}
            />
          </li>
        ))}
      </ul>
    </div>
  );
};
