import { useChangeCount } from "@lootlog/ui/hooks/use-change-count";
import type { ReactNode } from "react";
import { cn } from "cn";

type StatsLeaderboardValueProps = {
  value: number;
  children: ReactNode;
  detail?: ReactNode;
  live?: boolean;
  aligned: boolean;
};

export function StatsLeaderboardValue({
  value,
  children,
  detail,
  live,
  aligned,
}: StatsLeaderboardValueProps) {
  const valueChangeCount = useChangeCount(value);

  return (
    <span
      data-slot="rank-value"
      key={live ? valueChangeCount : undefined}
      className={cn(
        "shrink-0 text-sm font-semibold tabular-nums",
        aligned && "min-w-[7ch] text-right",
        detail && "flex flex-col items-end text-right",
        live &&
          valueChangeCount > 0 &&
          "-mx-1 animate-arrival rounded-sm px-1 motion-reduce:animate-none",
      )}
    >
      {children}
      {detail && (
        <span className="text-xs font-normal text-muted-foreground">
          {detail}
        </span>
      )}
    </span>
  );
}
