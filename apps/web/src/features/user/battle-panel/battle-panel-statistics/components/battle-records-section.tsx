import { BandSection } from "@lootlog/ui/components/band-section";
import { StatsTile } from "@lootlog/ui/components/stats-tile";
import { StatsTileGrid } from "@lootlog/ui/components/stats-tile-grid";
import type { BattleDurationStats, Streak } from "@/lib/api/battlelog-types";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { Link } from "@tanstack/react-router";
import { Hourglass, Timer, Zap } from "lucide-react";
import { useId, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { BattleStreakTile } from "./battle-streak-tile";
import { formatDuration } from "@/utils/date/format-duration";

type BattleRecordsSectionProps = {
  streak: Streak | undefined;
  duration: BattleDurationStats | undefined;
  isLoading: boolean;
};

const formatAverage = (seconds: number) =>
  seconds > 0 ? formatDuration(Math.round(seconds), "compact") : "–";

const formatBattleDuration = (battle: { duration: number } | null) =>
  battle ? formatDuration(Math.round(battle.duration), "compact") : "–";

export function BattleRecordsSection({
  streak,
  duration,
  isLoading,
}: BattleRecordsSectionProps) {
  const { t } = useTranslation();
  const headingId = useId();
  const pending = isLoading || !streak || !duration;
  const loadingValue = <Skeleton className="h-7 w-20" />;
  const loadingDetail = <Skeleton className="h-4 w-24 max-w-full" />;

  const battleLink = (
    battle: { battleId: string } | null | undefined,
  ): ReactNode =>
    battle && (
      <Link
        to="/@me/battle-panel/battles/$battleId"
        params={{ battleId: battle.battleId }}
        className="inline-flex min-h-6 items-center rounded-sm underline decoration-muted-foreground/60 underline-offset-4 focus-ring-inset hover:text-foreground"
      >
        {t("battlePanel.statistics.records.openBattle")}
      </Link>
    );

  return (
    <BandSection
      id={headingId}
      title={t("battlePanel.statistics.records.title")}
      tiled
    >
      <StatsTileGrid layout="summary" className="lg:grid-cols-2 xl:grid-cols-4">
        <BattleStreakTile
          streak={pending ? undefined : streak}
          loadingValue={loadingValue}
          loadingDetail={loadingDetail}
        />
        <StatsTile
          icon={Timer}
          label={t("battlePanel.statistics.records.averageDuration")}
          value={
            pending ? (
              loadingValue
            ) : (
              <span className="@max-[11rem]:text-base">
                <span className="whitespace-nowrap text-signal-ready">
                  {formatAverage(duration.avgWinDuration)}
                </span>
                <span className="px-1 text-muted-foreground">/</span>
                <span className="whitespace-nowrap text-destructive">
                  {formatAverage(duration.avgLossDuration)}
                </span>
              </span>
            )
          }
          detail={
            pending
              ? loadingDetail
              : t("battlePanel.statistics.records.averageDurationDetail")
          }
        />
        <StatsTile
          icon={Zap}
          label={t("battlePanel.statistics.records.fastest")}
          value={
            pending ? loadingValue : formatBattleDuration(duration.fastest)
          }
          detail={pending ? loadingDetail : battleLink(duration.fastest)}
        />
        <StatsTile
          icon={Hourglass}
          label={t("battlePanel.statistics.records.longestBattle")}
          value={
            pending ? loadingValue : formatBattleDuration(duration.longest)
          }
          detail={pending ? loadingDetail : battleLink(duration.longest)}
        />
      </StatsTileGrid>
    </BandSection>
  );
}
