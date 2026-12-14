import { ArrowRight } from "lucide-react";
import { cn } from "cn";
import { formatShare } from "@/components/fight/fight-stat-rows";
import { t } from "@/i18n/messages";

type BuildWinRateBarsProps = {
  before: number;
  after: number | null;
};

const formatDelta = (delta: number) =>
  (delta * 100).toLocaleString("pl-PL", {
    maximumFractionDigits: 1,
    signDisplay: "exceptZero",
  });

export function BuildWinRateBars({ before, after }: BuildWinRateBarsProps) {
  const bars = [
    {
      id: "current",
      share: before,
      label: t("buildFinder.results.currentBar", {
        share: formatShare(before),
      }),
      className: "bg-muted-foreground/50",
    },
    ...(after === null
      ? []
      : [
          {
            id: "proposed",
            share: after,
            label: t("buildFinder.results.proposedBar", {
              share: formatShare(after),
            }),
            className: "bg-signal-ready shadow-[0_0_12px_var(--signal-ready)]",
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
            <span className="text-5xl leading-none font-semibold text-signal-ready">
              {formatShare(after)}
            </span>
            <span className="rounded-full bg-signal-ready/15 px-2 py-0.5 text-sm font-semibold text-signal-ready">
              {t("buildFinder.results.winRateDelta", {
                delta: formatDelta(after - before),
              })}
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
