import type { ReactNode } from "react";
import { cn } from "cn";
import { formatNumber } from "@lootlog/domain/locale";
import { BATTLE_TEXT_COLORS } from "@lootlog/battle-ui/lib/battle-color-palette";
import { RunCounts } from "@/components/common/run-counts";
import { RunShare } from "@/components/common/run-share";
import { SegmentedProgress } from "@/components/common/segmented-progress";
import { formatElapsed, useElapsedSeconds } from "@/hooks/use-elapsed-seconds";
import { t } from "@/i18n/messages";
import { useFighterNames } from "@/lib/fight/fight-names";
import type { FightRunning as FightRunningState } from "@/lib/fight/fight-simulation-store";

type FightRunningProps = {
  running: FightRunningState;
  runs: number;
  isLearning: boolean;
  action: ReactNode;
};

export function FightRunning({
  running,
  runs,
  isLearning,
  action,
}: FightRunningProps) {
  const names = useFighterNames();
  const elapsed = useElapsedSeconds(running.startedAt);
  const progress = running.share;

  const counts = [
    [t("fightPage.runningElapsed"), formatElapsed(elapsed)],
    [
      t("fightPage.runningFights"),
      `${formatNumber(Math.round(progress * runs))} / ${formatNumber(runs)}`,
    ],
  ] as const;

  return (
    <section
      aria-label={t("fightPage.progress")}
      className="flex w-full max-w-md flex-col gap-6 px-4"
    >
      <p className="flex min-w-0 items-baseline gap-2 text-sm font-semibold">
        <span className={cn("truncate", BATTLE_TEXT_COLORS.team.friendly)}>
          {names.mine}
        </span>
        <span className="font-normal text-muted-foreground">
          {t("fightPage.versus")}
        </span>
        <span className={cn("truncate", BATTLE_TEXT_COLORS.team.enemy)}>
          {names.opponent}
        </span>
      </p>
      <RunShare
        share={progress}
        phase={t(isLearning ? "fightPage.learning" : "fightPage.runningTitle")}
      />
      <SegmentedProgress
        label={t("fightPage.progress")}
        segmentCount={1}
        share={progress}
      />
      <div className="flex flex-wrap items-end justify-between gap-6">
        <RunCounts counts={counts} />
        {action}
      </div>
    </section>
  );
}
