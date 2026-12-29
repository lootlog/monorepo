import { DENSE_TEXT_CLASS } from "@lootlog/ui/lib/typography";
import { formatLevel } from "@lootlog/domain/profession";
import { cn } from "cn";
import type { FC } from "react";
import { BattleStatBar } from "./battle-stat-bar";
import type { BattlePlayerRankingEntry } from "./utils/battle-player-ranking";
import { formatNumber } from "@lootlog/domain/locale";

export type BattlePlayerRankingRowProps = {
  entry: BattlePlayerRankingEntry;
  isCurrentCharacter: boolean;
  position: number;
};

export const BattlePlayerRankingRow: FC<BattlePlayerRankingRowProps> = ({
  entry,
  isCurrentCharacter,
  position,
}) => (
  <li
    className={cn(
      "grid grid-cols-[1.25rem_minmax(0,1fr)_auto] items-baseline gap-x-2 gap-y-1",
      DENSE_TEXT_CLASS,
    )}
  >
    <span className="text-right text-xs tabular-nums text-muted-foreground">
      {position}
    </span>
    <span className="flex min-w-0 flex-wrap items-baseline gap-x-1.5">
      <span
        className={cn(
          "wrap-anywhere font-medium",
          isCurrentCharacter &&
            "font-semibold text-[color:var(--battle-friendly,var(--signal-ready))]",
        )}
      >
        {entry.warrior.name}
      </span>
      <span className="shrink-0 text-xs text-muted-foreground">
        {formatLevel(entry.warrior.lvl, entry.warrior.prof)}
      </span>
    </span>
    <span className="flex items-baseline justify-end gap-1.5 tabular-nums">
      <span className="font-semibold">{formatNumber(entry.value)}</span>
      <span className="w-9 text-right text-xs text-muted-foreground">
        {Math.round(entry.share * 100)}%
      </span>
    </span>
    <BattleStatBar
      friendly={entry.isFriendly}
      relative={entry.relative}
      className="col-start-2 col-span-2"
    />
  </li>
);
