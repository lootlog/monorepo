import { TableCell } from "@lootlog/ui/components/table";
import type { BattleStatValue } from "@lootlog/battle-ui/lib/battle-stat-definitions";
import { cn } from "cn";
import type { FC } from "react";
import { BattleStatBar } from "./battle-stat-bar";

export type OneVsOneStatValueCellProps = {
  compact?: boolean;
  label: string;
  opposingValue: BattleStatValue;
  side: "friendly" | "enemy";
  value: BattleStatValue;
};

const toMagnitude = (value: BattleStatValue) =>
  Number.isFinite(value) ? Math.abs(Number(value)) : null;

export const OneVsOneStatValueCell: FC<OneVsOneStatValueCellProps> = ({
  compact,
  label,
  opposingValue,
  side,
  value,
}) => {
  const magnitude = toMagnitude(value);
  const opposingMagnitude = toMagnitude(opposingValue);
  const isComparable = magnitude !== null && opposingMagnitude !== null;
  const largest = isComparable ? Math.max(magnitude, opposingMagnitude) : 0;
  const share = isComparable && largest > 0 ? magnitude / largest : 0;
  const isLeading = isComparable && magnitude > opposingMagnitude;

  return (
    <TableCell
      className={cn(
        "relative px-1.5! text-center tabular-nums whitespace-normal wrap-anywhere",
        compact ? "h-9 py-1.5" : "py-2",
        isLeading && "font-semibold",
        magnitude === 0 && "text-muted-foreground",
      )}
    >
      {label}
      {isComparable && magnitude !== opposingMagnitude && (
        <BattleStatBar
          friendly={side === "friendly"}
          relative={share}
          className={cn(
            "absolute inset-x-2 bottom-1 opacity-75",
            side === "friendly" && "rotate-180",
          )}
        />
      )}
    </TableCell>
  );
};
