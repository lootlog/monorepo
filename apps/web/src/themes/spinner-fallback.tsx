import { cn } from "cn";

export const SpinnerFallback = ({ className }: { className?: string }) => (
  <div
    className={cn(
      "size-14 animate-spin rounded-full border-2 border-current border-t-transparent",
      className,
    )}
  />
);
