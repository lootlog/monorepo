/* oxlint-disable react-doctor/no-array-index-as-key -- A turn contains an immutable ordered bonus log; repeated activations can have the same bonus and recipient, so occurrence indices preserve distinct entries. */
import { cn } from "cn";
import { useTranslation } from "react-i18next";
import {
  formatBattleHpTimelineTooltipNumber,
  type getBattleHpTimelineTooltipPayload,
  type BattleHpTimelineTooltipDeltaKey,
  type BattleHpTimelineTooltipSeries,
} from "./battle-hp-timeline-tooltip";
import { BattleHpTimelineSeriesSwatch } from "./battle-hp-timeline-series-swatch";
import { PRODUCT_LOCALE } from "@lootlog/domain/locale";

type BattleHpTimelineTooltipPanelProps = {
  tooltipData: NonNullable<
    ReturnType<typeof getBattleHpTimelineTooltipPayload>
  >;
  series: BattleHpTimelineTooltipSeries[];
  getTeamLabel: (team: number) => string;
};

const deltaClassNameByKey = {
  damage: "text-rose-500",
  healing: "text-emerald-500",
  mitigation: "text-sky-500",
} satisfies Record<BattleHpTimelineTooltipDeltaKey, string>;

export function BattleHpTimelineTooltipPanel({
  tooltipData,
  series,
  getTeamLabel,
}: BattleHpTimelineTooltipPanelProps) {
  const { i18n, t } = useTranslation();
  const locale = i18n.language || PRODUCT_LOCALE;

  const formatNumber = (value: number) =>
    formatBattleHpTimelineTooltipNumber(value, locale);

  const formatPercent = (value: number) => `${formatNumber(value)}%`;

  return (
    <div className="pointer-events-none grid min-w-[15rem] max-w-[min(19rem,calc(100dvw-1rem))] gap-2 rounded-lg border border-border/60 bg-background px-3 py-2.5 text-xs shadow-xl">
      <div>
        <p className="font-semibold leading-none text-foreground">
          {t("battlePanel.single.chart.turnTooltip", {
            turn: tooltipData.turn,
          })}
        </p>
      </div>

      <div className="grid gap-1.5">
        {series.map((item) => {
          const value = item.getValue(tooltipData);

          return (
            <div
              key={item.key}
              className="flex items-center justify-between gap-3"
            >
              <span className="flex min-w-0 items-center gap-1.5 text-muted-foreground">
                <BattleHpTimelineSeriesSwatch
                  color={item.color}
                  isAverage={item.isAverage}
                />
                <span className="truncate">{item.label}</span>
              </span>
              <span className="font-mono font-medium tabular-nums text-foreground">
                {value === undefined ? "–" : formatPercent(value)}
              </span>
            </div>
          );
        })}
      </div>

      {tooltipData.deltas.length > 0 ? (
        <div className="grid gap-1.5 border-t border-border/60 pt-2">
          <p className="text-2xs font-medium uppercase text-muted-foreground">
            {t("battlePanel.single.chart.tooltip.deltas")}
          </p>
          {tooltipData.deltas.map((delta) => (
            <div
              key={delta.key}
              className="flex items-center justify-between gap-3"
            >
              <span className="text-muted-foreground">{t(delta.labelKey)}</span>
              <span
                className={cn(
                  "font-mono font-medium tabular-nums",
                  deltaClassNameByKey[delta.key],
                )}
              >
                {formatNumber(delta.value)}
              </span>
            </div>
          ))}
        </div>
      ) : null}

      {tooltipData.legendaryBonuses.length > 0 ? (
        <div className="grid gap-1.5 border-t border-border/60 pt-2">
          <p className="text-2xs font-medium uppercase text-muted-foreground">
            {t("battlePanel.single.chart.legendary.title")}
          </p>
          {tooltipData.legendaryBonuses.map((bonus, index) => (
            <div
              key={`${bonus.labelKey}:${bonus.recipientName ?? bonus.team}:${index}`}
              className="flex min-w-0 items-center gap-1.5 text-muted-foreground"
            >
              <span
                className="size-2 shrink-0 rounded-full"
                style={{ backgroundColor: bonus.color }}
              />
              <span className="truncate">
                {t("battlePanel.single.chart.legendary.bonusRecipient", {
                  bonus: t(bonus.labelKey),
                  recipient: bonus.recipientName ?? getTeamLabel(bonus.team),
                })}
              </span>
            </div>
          ))}
        </div>
      ) : null}

      {tooltipData.flagLabelKeys.length > 0 ? (
        <div className="flex flex-wrap gap-1 border-t border-border/60 pt-2">
          {tooltipData.flagLabelKeys.map((labelKey) => (
            <span
              key={labelKey}
              className="rounded-sm border border-border/70 bg-muted/40 px-1.5 py-0.5 text-2xs leading-none text-muted-foreground"
            >
              {t(labelKey)}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}
