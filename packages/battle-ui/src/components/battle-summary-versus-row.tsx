import { DENSE_TEXT_CLASS } from "@lootlog/ui/lib/typography";
import { cn } from "cn";
import type { FC } from "react";
import { BATTLE_TEXT_COLORS } from "../lib/battle-color-palette";
import { formatNumber } from "@lootlog/domain/locale";

export type BattleSummaryVersusRowProps = {
  enemyValue: number;
  friendlyValue: number;
  label: string;
};

export const BattleSummaryVersusRow: FC<BattleSummaryVersusRowProps> = ({
  enemyValue,
  friendlyValue,
  label,
}) => {
  const total = friendlyValue + enemyValue;
  const friendlyLeads = friendlyValue > enemyValue;
  const enemyLeads = enemyValue > friendlyValue;

  const friendlyShare = total === 0 ? 0.5 : friendlyValue / total;

  return (
    <li className={cn(DENSE_TEXT_CLASS, "flex flex-col gap-1")}>
      <div className="grid grid-cols-[minmax(max-content,1fr)_auto_minmax(max-content,1fr)] items-baseline gap-2">
        <span
          className={cn(
            "tabular-nums",
            friendlyLeads
              ? cn("font-semibold", BATTLE_TEXT_COLORS.team.friendly)
              : "text-muted-foreground",
          )}
        >
          {formatNumber(friendlyValue)}
        </span>
        <span className="text-center wrap-anywhere text-muted-foreground">
          {label}
        </span>
        <span
          className={cn(
            "text-right tabular-nums",
            enemyLeads
              ? cn("font-semibold", BATTLE_TEXT_COLORS.team.enemy)
              : "text-muted-foreground",
          )}
        >
          {formatNumber(enemyValue)}
        </span>
      </div>
      <div
        className={cn(
          "flex h-1.5 overflow-hidden rounded-full",
          friendlyValue > 0 && enemyValue > 0 && "gap-0.5",
        )}
        aria-hidden
      >
        <span
          className="bg-green-500/80"
          style={{ width: `${friendlyShare * 100}%` }}
        />
        <span className="flex-1 bg-red-500/80" />
      </div>
    </li>
  );
};
