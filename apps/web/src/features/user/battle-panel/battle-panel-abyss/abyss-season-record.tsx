import { BATTLE_TEXT_COLORS } from "@lootlog/battle-ui/lib/battle-color-palette";
import type { AbyssSeason } from "@/lib/api/battlelog-types";

export function AbyssSeasonRecord({ season }: { season: AbyssSeason }) {
  return (
    <span>
      <span className={BATTLE_TEXT_COLORS.result.won}>{season.wins}</span>
      <span className="px-1 text-muted-foreground">–</span>
      <span className={BATTLE_TEXT_COLORS.result.lost}>{season.losses}</span>
    </span>
  );
}
