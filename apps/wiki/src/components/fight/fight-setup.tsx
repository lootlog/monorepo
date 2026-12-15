import type { ReactNode } from "react";
import { cn } from "cn";
import { FightSidebar } from "./fight-sidebar";

type FightSetupProps = {
  fighters: ReactNode;
  characterStats: ReactNode;
  emptyState: ReactNode;
  isRunning: boolean;
};

export function FightSetup({
  fighters,
  characterStats,
  emptyState,
  isRunning,
}: FightSetupProps) {
  return (
    <div className="grid items-start min-[100rem]:grid-cols-[20rem_minmax(0,1fr)]">
      <FightSidebar fighters={fighters} characterStats={characterStats} />
      <div
        className={cn(
          "min-w-0 items-center justify-center min-[100rem]:flex min-[100rem]:min-h-[calc(100dvh-var(--page-column-top))] min-[100rem]:py-0",
          isRunning ? "flex py-10" : "hidden",
        )}
      >
        {emptyState}
      </div>
      <div className="min-[100rem]:hidden">{characterStats}</div>
    </div>
  );
}
