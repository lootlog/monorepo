import { cn } from "cn";
import type { ReactNode } from "react";

type DetailBarFactProps = {
  label: string;
  children: ReactNode;
  className?: string;
  wrap?: boolean | "row";
};

export const DetailBarFact = ({
  label,
  children,
  wrap = false,
  className,
}: DetailBarFactProps) => (
  <div
    className={cn(
      "flex min-w-0 flex-col gap-0.5 @min-[36rem]/detail-bar:border-l @min-[36rem]/detail-bar:px-4 @min-[36rem]/detail-bar:first:border-l-0 @min-[36rem]/detail-bar:first:pl-0",
      wrap === "row" &&
        "col-span-full @max-[36rem]/detail-bar:flex-row @max-[36rem]/detail-bar:flex-wrap @max-[36rem]/detail-bar:items-baseline @max-[36rem]/detail-bar:gap-x-2",
      className,
    )}
  >
    <span className="text-xs text-muted-foreground">{label}</span>
    <span
      className={cn(
        "block min-w-0 text-sm leading-5 font-medium tabular-nums",
        wrap ? "wrap-anywhere" : "truncate",
      )}
    >
      {children}
    </span>
  </div>
);
