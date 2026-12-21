import type { FC } from "react";
import { useTranslation } from "@/i18n/translation";
import { LootSplitStatusCount } from "./loot-split-status-count";

type LootSplitStatusCountsProps = {
  choosing: number;
  timedOut: number;
  unknown: number;
};

export const LootSplitStatusCounts: FC<LootSplitStatusCountsProps> = ({
  choosing,
  timedOut,
  unknown,
}) => {
  const { t } = useTranslation("lootSplit");

  if (choosing + timedOut + unknown === 0) return null;

  return (
    <span className="ll:flex ll:gap-2">
      {choosing > 0 ? (
        <LootSplitStatusCount
          status="choosing"
          count={choosing}
          label={t("choosingCount", { count: choosing })}
          className="ll:text-amber-300"
        />
      ) : null}
      {timedOut > 0 ? (
        <LootSplitStatusCount
          status="timedOut"
          count={timedOut}
          label={t("timedOutCount", { count: timedOut })}
          className="ll:text-rose-300"
        />
      ) : null}
      {unknown > 0 ? (
        <LootSplitStatusCount
          status="unknown"
          count={unknown}
          label={t("unknownCount", { count: unknown })}
          className="ll:text-foreground/55"
        />
      ) : null}
    </span>
  );
};
