import type { ReactNode } from "react";
import { cn } from "cn";

type SettingRowProps = {
  label: string;
  labelId?: string;
  description?: string;
  isStacked?: boolean;
  children: ReactNode;
};

export function SettingRow({
  label,
  labelId,
  description,
  isStacked = false,
  children,
}: SettingRowProps) {
  return (
    <div
      className={cn(
        "flex gap-x-6 gap-y-2 border-b border-border/50 py-2.5 last:border-b-0",
        isStacked ? "flex-col" : "flex-wrap items-center",
      )}
    >
      <div className="flex min-w-48 flex-1 flex-col gap-0.5">
        <span id={labelId} className="text-sm font-medium">
          {label}
        </span>
        {description ? (
          <span className="max-w-prose text-xs text-pretty text-muted-foreground">
            {description}
          </span>
        ) : null}
      </div>
      <div
        className={cn(
          "flex min-w-0 flex-wrap items-center gap-2",
          !isStacked && "justify-end",
        )}
      >
        {children}
      </div>
    </div>
  );
}
