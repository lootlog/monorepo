import {
  BATTLE_BADGE_COLORS,
  BATTLE_SURFACE_COLORS,
  BATTLE_TEXT_COLORS,
} from "@lootlog/battle-ui/lib/battle-color-palette";
import { ArrowRight } from "lucide-react";
import { cn } from "cn";
import {
  formatShare,
  formatWinRateInterval,
} from "@/components/fight/fight-stat-rows";
import { t } from "@/i18n/messages";
import { formatWinRateDelta } from "./build-win-rate-delta";

type BuildWinRateBarsProps = {
  generated: boolean;
  runs: number;
  before: number;
  after: number | null;
};

export function BuildWinRateBars({
  before,
  after,
  generated,
  runs,
}: BuildWinRateBarsProps) {
  const increased = after !== null && after > before;

  const bars = [
    {
      id: "current",
      share: before,
      label: t(
        generated
          ? "buildFinder.results.generatedBar"
          : "buildFinder.results.currentBar",
        {
          share: formatShare(before),
          interval: formatWinRateInterval(before, runs),
        },
      ),
      className: generated
        ? BATTLE_SURFACE_COLORS.team.friendlyFill
        : "bg-muted-foreground/50",
    },
    ...(after === null
      ? []
      : [
          {
            id: "proposed",
            share: after,
            label: t("buildFinder.results.proposedBar", {
              share: formatShare(after),
              interval: formatWinRateInterval(after, runs),
            }),
            className: increased
              ? cn(
                  BATTLE_SURFACE_COLORS.team.friendlyFill,
                  "shadow-[0_0_12px_var(--color-green-500)]",
                )
              : "bg-muted-foreground/50",
          },
        ]),
  ];

  return (
    <div className="flex flex-col gap-3">
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1 tabular-nums">
        {after === null ? (
          <span className="text-5xl leading-none font-semibold">
            {formatShare(before)}
          </span>
        ) : (
          <>
            <span className="text-2xl leading-none text-muted-foreground">
              {formatShare(before)}
            </span>
            <ArrowRight
              aria-label={t("buildFinder.replacedBy")}
              className="size-5 self-center text-muted-foreground"
            />
            <span
              className={cn(
                "text-5xl leading-none font-semibold",
                increased && BATTLE_TEXT_COLORS.result.won,
              )}
            >
              {formatShare(after)}
            </span>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-sm font-semibold",
                increased
                  ? BATTLE_BADGE_COLORS.result.won
                  : BATTLE_BADGE_COLORS.result.unfinished,
              )}
            >
              {formatWinRateDelta(after - before)}
            </span>
          </>
        )}
      </p>
      <ul className="flex flex-col gap-1.5">
        {bars.map((bar) => (
          <li key={bar.id} className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground tabular-nums">
              {bar.label}
            </span>
            <span
              aria-hidden="true"
              className="flex h-2 overflow-hidden rounded-full bg-muted"
            >
              <span
                className={cn(
                  "origin-left animate-bar-grow rounded-full",
                  bar.className,
                )}
                style={{ width: `${bar.share * 100}%` }}
              />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
