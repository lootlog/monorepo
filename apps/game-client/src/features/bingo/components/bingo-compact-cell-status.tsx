import { Check, Lock } from "lucide-react";
import { getFixedT } from "@/i18n/translation";

const t = getFixedT("bingo");

type BingoCompactCellStatusProps = {
  readonly isCompleted: boolean;
  readonly isLockedByOther: boolean;
  readonly currentCount: number;
  readonly targetCount: number;
};

export const BingoCompactCellStatus = ({
  isCompleted,
  isLockedByOther,
  currentCount,
  targetCount,
}: BingoCompactCellStatusProps) => {
  if (isCompleted) {
    return (
      <span className="ll:inline-flex ll:items-center ll:gap-0.5 ll:font-semibold ll:text-emerald-300">
        <Check className="ll:size-2.5" aria-hidden="true" />
        {t("tile.completed")}
      </span>
    );
  }

  if (isLockedByOther) {
    return <Lock className="ll:size-2.5 ll:text-white/40" aria-hidden="true" />;
  }

  return (
    <span className="ll:tabular-nums ll:text-white/70">
      {t("tile.progress", {
        current: currentCount,
        target: targetCount,
      })}
    </span>
  );
};
