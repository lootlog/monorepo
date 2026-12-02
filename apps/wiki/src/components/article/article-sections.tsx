import type { ReactNode } from "react";
import { cn } from "cn";

type ArticleSectionsProps = {
  className?: string;
  children: ReactNode;
};

export function ArticleSections({ className, children }: ArticleSectionsProps) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-10", className)}>
      {children}
    </div>
  );
}
