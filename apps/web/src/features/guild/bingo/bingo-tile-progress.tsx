import { cn } from "cn";
import { Progress } from "@lootlog/ui/components/progress";
import { Crown, Flame } from "lucide-react";

type BingoTileProgressProps = {
  readonly list?: boolean;
  readonly compactLabel: string;
  readonly isStreak: boolean;
  readonly progressLabel: string;
  readonly isCompleted: boolean;
  readonly fillWidth: number;
  readonly lockedByName: string | undefined;
};

export const BingoTileProgress = ({
  list,
  compactLabel,
  isStreak,
  progressLabel,
  isCompleted,
  fillWidth,
  lockedByName,
}: BingoTileProgressProps) => (
  <div
    className={cn(
      "w-full space-y-1.5 @max-[5.5rem]/cell:space-y-0",
      list &&
        "col-start-2 row-start-1 row-span-2 min-w-16 max-w-24 @min-[32rem]/cell:max-w-none",
    )}
  >
    <div className="flex flex-wrap items-center justify-between gap-1 text-xs @max-[5.5rem]/cell:justify-center">
      <span className="inline-flex items-center gap-1 font-medium tabular-nums text-foreground @max-[10rem]/cell:hidden">
        {isStreak ? <Flame className="size-3 text-signal-timer" /> : null}
        {progressLabel}
      </span>
      <span
        className={cn(
          "text-muted-foreground tabular-nums wrap-anywhere @min-[10rem]/cell:hidden",
          compactLabel.length > 4 && "@max-[5rem]/cell:hidden",
        )}
      >
        {compactLabel}
      </span>
      {compactLabel.length > 4 && (
        <span className="tabular-nums @min-[5rem]/cell:hidden">
          {fillWidth}%
        </span>
      )}
      {lockedByName ? (
        <span className="inline-flex min-w-0 items-center gap-1 text-xs text-muted-foreground @max-[10rem]/cell:hidden">
          <Crown className="size-3 shrink-0 text-signal-timer" />
          <span className="wrap-anywhere">{lockedByName}</span>
        </span>
      ) : null}
    </div>
    <Progress
      aria-hidden="true"
      className="@max-[5.5rem]/cell:hidden motion-reduce:[&_[data-slot=progress-indicator]]:transition-none"
      variant={isCompleted ? "ready" : "default"}
      value={fillWidth}
    />
  </div>
);
