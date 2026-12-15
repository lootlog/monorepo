import type { ReactNode } from "react";
import { FightSidebar } from "./fight-sidebar";

type FightSetupProps = {
  fighters: ReactNode;
  characterStats: ReactNode;
  emptyState: ReactNode;
};

export function FightSetup({
  fighters,
  characterStats,
  emptyState,
}: FightSetupProps) {
  return (
    <div className="grid items-start min-[100rem]:grid-cols-[20rem_minmax(0,1fr)]">
      <FightSidebar fighters={fighters} characterStats={characterStats} />
      <div className="hidden min-h-[calc(100dvh-var(--page-column-top))] min-w-0 items-center justify-center min-[100rem]:flex">
        {emptyState}
      </div>
      <div className="min-[100rem]:hidden">{characterStats}</div>
    </div>
  );
}
