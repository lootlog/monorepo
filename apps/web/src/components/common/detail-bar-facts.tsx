import { cn } from "cn";
import type { ReactNode } from "react";

export const DetailBarFacts = ({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) => (
  <div
    className={cn(
      "grid w-full grid-cols-2 gap-x-4 gap-y-3 @min-[36rem]/detail-bar:flex @min-[36rem]/detail-bar:w-auto @min-[36rem]/detail-bar:gap-0",
      className,
    )}
  >
    {children}
  </div>
);
