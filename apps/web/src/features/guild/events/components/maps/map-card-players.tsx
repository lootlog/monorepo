import { AlertTriangle } from "lucide-react";
import { PlayerTile } from "@/components/tiles/player-tile";
import type { PlayerPresence } from "@/lib/gateway-client";

type MapCardPlayersProps = {
  players: PlayerPresence[];
};

export const MapCardPlayers = ({ players }: MapCardPlayersProps) => {
  return (
    <div className="flex flex-wrap items-center gap-1 border-t border-border/50 px-3 py-2">
      {players.slice(0, 5).map((player) => (
        <div key={player.sessionId} className="relative">
          <PlayerTile
            player={{
              id: player.characterId,
              name: player.name,
              icon: player.icon,
              lvl: player.lvl,
              prof: player.prof,
            }}
            className={player.isAfk ? "opacity-50" : ""}
          />
          {player.isAfk && (
            <div className="absolute -right-1 -top-1 z-10">
              <AlertTriangle className="size-3 text-signal-timer" />
            </div>
          )}
        </div>
      ))}
      {players.length > 5 && (
        <span className="text-xs tabular-nums text-muted-foreground">
          +{players.length - 5}
        </span>
      )}
    </div>
  );
};
