import { cn } from "cn";
import {
  BATTLE_SURFACE_COLORS,
  BATTLE_TEXT_COLORS,
} from "@lootlog/battle-ui/lib/battle-color-palette";
import { RefreshCw } from "lucide-react";
import { formatNumber } from "@lootlog/domain/locale";
import { Button } from "@lootlog/ui/components/button";
import { SectionCard } from "@lootlog/ui/components/section-card";
import { t } from "@/i18n/messages";
import type { FighterSummary, FightSummary } from "@/lib/fight/fight-summary";
import { FightKpi } from "./fight-kpi";
import { FightNotes } from "./fight-notes";
import {
  formatShare,
  formatTenths,
  formatWinRateInterval,
} from "./fight-stat-rows";

type FightOutcomeProps = {
  summary: FightSummary;
  notes: readonly string[];
  isStale: boolean;
  onSimulate: () => void;
};

const hpOnWin = (fighter: FighterSummary | undefined) =>
  fighter?.averageHpLeftOnWin === null || fighter === undefined
    ? t("fightPage.noWins")
    : formatShare(fighter.averageHpLeftOnWin);

export function FightOutcome({
  summary,
  notes,
  isStale,
  onSimulate,
}: FightOutcomeProps) {
  const [mine, theirs] = summary.fighters;
  const won = summary.winRate[0] ?? 0;
  const lost = summary.winRate[1] ?? 0;

  return (
    <SectionCard
      variant="band"
      aria-label={t("fightPage.outcomeTitle")}
      className="flex flex-col"
    >
      {isStale ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-border bg-signal-timer/15 px-3 py-1.5 text-sm text-foreground sm:px-4">
          <RefreshCw
            aria-hidden="true"
            className="size-4 shrink-0 text-signal-timer"
          />
          <span className="min-w-0 flex-1 font-medium">
            {t("fightPage.stale")}
          </span>
          <Button size="xs" variant="outline" onClick={onSimulate}>
            {t("fightPage.simulateAgain")}
          </Button>
        </div>
      ) : null}
      <div className="flex flex-col gap-3 px-3 py-4 sm:px-4">
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-baseline gap-x-3 tabular-nums">
            <span
              className={cn(
                "text-3xl leading-none font-semibold",
                BATTLE_TEXT_COLORS.result.won,
              )}
            >
              {formatShare(won)}
            </span>
            <span className="text-xs text-muted-foreground">
              {t("fightPage.winRateDetail", {
                interval: formatWinRateInterval(won, summary.runs),
                runs: formatNumber(summary.runs),
              })}
            </span>
            <span className="ml-auto text-xs text-muted-foreground">
              {t("fightPage.drawRateDetail", {
                rate: formatShare(summary.drawRate),
              })}
            </span>
            <span className="text-xs text-muted-foreground">
              {t("fightPage.lossRateDetail")}
            </span>
            <span
              className={cn(
                "text-lg leading-none font-semibold",
                BATTLE_TEXT_COLORS.result.lost,
              )}
            >
              {formatShare(lost)}
            </span>
          </div>
          <div
            role="img"
            aria-label={t("fightPage.outcomeBarLabel", {
              won: formatShare(won),
              drawn: formatShare(summary.drawRate),
              lost: formatShare(lost),
            })}
            className="flex h-2.5 overflow-hidden rounded-full bg-muted"
          >
            <span
              className={BATTLE_SURFACE_COLORS.team.friendlyFill}
              style={{ width: `${won * 100}%` }}
            />
            <span
              className="bg-muted-foreground/40"
              style={{ width: `${summary.drawRate * 100}%` }}
            />
            <span
              className={BATTLE_SURFACE_COLORS.team.enemyFill}
              style={{ width: `${lost * 100}%` }}
            />
          </div>
        </div>
        <div className="flex flex-wrap items-end gap-x-10 gap-y-2 border-t border-border/50 pt-2">
          <dl className="flex flex-wrap gap-x-10 gap-y-2">
            <FightKpi
              label={t("fightPage.fightLength")}
              value={t("fightPage.fightLengthValue", {
                moves: formatTenths(summary.averageMoves),
              })}
              detail={t("fightPage.fightLengthDetail", {
                median: formatNumber(summary.moves.median),
                p10: formatNumber(summary.moves.p10),
                p90: formatNumber(summary.moves.p90),
              })}
            />
            <FightKpi
              label={t("fightPage.hpLeft")}
              value={formatShare(mine?.averageHpLeft ?? 0)}
              detail={t("fightPage.hpLeftDetail", { won: hpOnWin(mine) })}
            />
            <FightKpi
              label={t("fightPage.opponentHpLeft")}
              value={formatShare(theirs?.averageHpLeft ?? 0)}
              detail={t("fightPage.hpLeftDetail", { won: hpOnWin(theirs) })}
            />
          </dl>
          <FightNotes notes={notes} />
        </div>
      </div>
    </SectionCard>
  );
}
