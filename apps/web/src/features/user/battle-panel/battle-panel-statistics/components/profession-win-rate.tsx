import { PROFESSION_SHORTNAMES } from "@lootlog/domain/profession";
import { formatBattleMetric } from "@lootlog/battle-ui/lib/value-utils";
import { clamp } from "es-toolkit";
import { BattleRecord } from "../../components/battle-record";
import { getProfessionColor } from "@/lib/utils/professions";
import { useTranslation } from "react-i18next";
import { StatsLeaderboardSection } from "@/components/common/stats-leaderboard-section";
import {
  LIST_TILE_INSET_CLASS,
  LIST_TILE_RULE_CLASS,
} from "@lootlog/ui/lib/list-tile";
import { cn } from "cn";

interface ProfessionWinRate {
  prof: string;
  wins: number;
  losses: number;
  totalBattles: number;
  winRate: number;
}

interface ProfessionWinRateChartProps {
  data: ProfessionWinRate[];
  isLoading?: boolean;
}

export function ProfessionWinRateChart({
  data,
  isLoading,
}: ProfessionWinRateChartProps) {
  const { t } = useTranslation();
  const rows = [...data].sort((a, b) => b.totalBattles - a.totalBattles);

  return (
    <StatsLeaderboardSection
      emptyScene="battle"
      title={t("battlePanel.statistics.professionWinRate.title")}
      isLoading={isLoading}
      loadingRows={PROFESSION_SHORTNAMES.length}
      emptyMessage={
        data.length === 0
          ? t("battlePanel.statistics.professionWinRate.empty")
          : undefined
      }
    >
      {rows.map((row) => {
        const professionName = t(`professions.${row.prof.toLowerCase()}`, {
          defaultValue: row.prof,
        });

        return (
          <li
            key={row.prof}
            data-list-tile
            className={cn(
              "flex min-h-12 min-w-0 flex-col justify-center gap-1.5 py-2 xl:min-h-[calc(3.5rem+1px)]",
              LIST_TILE_RULE_CLASS,
              LIST_TILE_INSET_CLASS,
            )}
          >
            <div className="flex min-w-0 items-center justify-between gap-3 text-sm">
              <span
                data-slot="battle-profession"
                data-profession={row.prof.toLowerCase()}
                className="inline-flex items-center gap-1.5 wrap-anywhere font-medium"
              >
                {professionName}
              </span>
              <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                <BattleRecord wins={row.wins} losses={row.losses} />
                <span className="ml-3 inline-block min-w-[6ch] text-right text-sm font-semibold text-foreground">
                  {formatBattleMetric(row.winRate)}%
                </span>
              </span>
            </div>
            <div
              // oxlint-disable-next-line react-doctor/prefer-tag-over-role -- a native meter cannot take the per-profession fill colour without vendor pseudo-elements
              role="meter"
              aria-label={t(
                "battlePanel.statistics.professionWinRate.tooltipBattles",
                {
                  profession: professionName,
                  count: row.totalBattles,
                },
              )}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={row.winRate}
              className="h-1 overflow-hidden rounded-full bg-muted"
            >
              <div
                className="h-full rounded-full"
                style={{
                  width: `${clamp(row.winRate, 0, 100)}%`,
                  backgroundColor: getProfessionColor(row.prof),
                }}
              />
            </div>
          </li>
        );
      })}
    </StatsLeaderboardSection>
  );
}
