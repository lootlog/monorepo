import type { ReactNode } from "react";
import { FightModesSummary } from "./fight-modes-summary";
import { FightNav } from "./fight-nav";

export function FightToolbar({ children }: { children?: ReactNode }) {
  return (
    <div className="sticky top-(--page-sticky-top) z-30 -mx-4 flex flex-col border-b border-border bg-background px-4 md:-mx-6 md:px-6 xl:flex-row xl:items-center xl:gap-4 xl:py-1.5">
      <FightNav />
      <div className="ml-auto min-w-0 max-2xl:hidden">
        <FightModesSummary />
      </div>
      {children ? (
        <div className="xl:shrink-0 xl:max-2xl:ml-auto max-xl:-mx-4 max-xl:border-t max-xl:border-border/60 max-xl:px-4 max-xl:py-2 max-xl:md:-mx-6 max-xl:md:px-6">
          {children}
        </div>
      ) : null}
    </div>
  );
}
