import type { ReactNode } from "react";
import { FightModesSummary } from "./fight-modes-summary";
import { type FightPage, FightNav } from "./fight-nav";

type FightToolbarProps = {
  current: FightPage;
  children?: ReactNode;
};

export function FightToolbar({ current, children }: FightToolbarProps) {
  return (
    <div className="sticky top-14 z-30 -mx-4 flex flex-col border-b border-border bg-background px-4 md:-mx-6 md:px-6 xl:flex-row xl:items-center xl:gap-4 xl:py-1.5">
      <FightNav current={current} />
      <div className="ml-auto max-xl:hidden">
        <FightModesSummary />
      </div>
      {children ? (
        <div className="max-xl:-mx-4 max-xl:border-t max-xl:border-border/60 max-xl:px-4 max-xl:py-2 max-xl:md:-mx-6 max-xl:md:px-6">
          {children}
        </div>
      ) : null}
    </div>
  );
}
