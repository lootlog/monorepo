import { Progress } from "@lootlog/ui/components/progress";
import { Crown, Flame } from "lucide-react";

type BingoTileProgressProps = {
  readonly coordinate: string;
  readonly isStreak: boolean;
  readonly progressLabel: string;
  readonly isCompleted: boolean;
  readonly fillWidth: number;
  readonly lockedByName: string | undefined;
};

export const BingoTileProgress = ({
  coordinate,
  isStreak,
  progressLabel,
  isCompleted,
  fillWidth,
  lockedByName,
}: BingoTileProgressProps) => (
  <div className="space-y-1.5">
    <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
      <span className="inline-flex items-center gap-1 font-medium text-foreground">
        {isStreak ? <Flame className="size-3 text-amber-500" /> : null}
        {progressLabel}
      </span>
      <span className="text-muted-foreground tabular-nums">{coordinate}</span>
      {lockedByName ? (
        <span className="inline-flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
          <Crown className="size-3 shrink-0 text-amber-500" />
          <span className="wrap-anywhere">{lockedByName}</span>
        </span>
      ) : null}
    </div>
    <Progress
      aria-hidden="true"
      className="[&_[data-slot=progress-track]]:h-1.5"
      variant={isCompleted ? "ready" : "default"}
      value={fillWidth}
    />
  </div>
);
