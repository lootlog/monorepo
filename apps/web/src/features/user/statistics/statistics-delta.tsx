import { EMPTY_VALUE } from "@/constants/empty-value";
import { cn } from "cn";
import { TrendingDown, TrendingUp } from "lucide-react";
import { PRODUCT_LOCALE } from "@lootlog/domain/locale";

const deltaFormatter = new Intl.NumberFormat(PRODUCT_LOCALE, {
  signDisplay: "exceptZero",
});

const percentFormatter = new Intl.NumberFormat(PRODUCT_LOCALE, {
  style: "percent",
  maximumFractionDigits: 0,
  signDisplay: "exceptZero",
});

type StatisticsDeltaProps = {
  delta: number | null;
  percent: number | null;
  className?: string;
};

export function StatisticsDelta({
  delta,
  percent,
  className,
}: StatisticsDeltaProps) {
  if (delta === null)
    return (
      <span className={cn("flex text-muted-foreground", className)}>
        {EMPTY_VALUE}
      </span>
    );

  const Icon = delta < 0 ? TrendingDown : TrendingUp;

  return (
    <span
      className={cn(
        "flex items-center gap-1 tabular-nums text-muted-foreground",
        className,
      )}
    >
      {delta !== 0 && <Icon className="size-3.5 shrink-0" aria-hidden />}
      {deltaFormatter.format(delta)}
      {percent !== null && delta !== 0 && (
        <span>({percentFormatter.format(percent / 100)})</span>
      )}
    </span>
  );
}
