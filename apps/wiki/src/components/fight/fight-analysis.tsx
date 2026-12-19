import type { ReactNode } from "react";
import { cn } from "cn";
import { FightSidebar } from "./fight-sidebar";

type FightAnalysisProps = {
  fighters: ReactNode;
  characterStats: ReactNode;
  outcome: ReactNode;
  results: ReactNode;
  fights: ReactNode;
  replay: ReactNode;
  isBusy: boolean;
  resultKey: number | undefined;
};

const ARRIVAL_CLASS =
  "animate-in duration-300 fade-in-0 slide-in-from-bottom-1 motion-reduce:animate-none";

const BUSY_CLASS = "transition-opacity aria-busy:opacity-50";

export function FightAnalysis({
  fighters,
  characterStats,
  outcome,
  results,
  fights,
  replay,
  isBusy,
  resultKey,
}: FightAnalysisProps) {
  return (
    <div className="grid items-start min-[100rem]:grid-cols-[20rem_minmax(0,1fr)]">
      <FightSidebar fighters={fighters} characterStats={characterStats} />
      <div className="flex min-w-0 flex-col">
        <div aria-busy={isBusy} className={BUSY_CLASS}>
          {outcome}
        </div>
        <div className="grid items-start xl:grid-cols-[minmax(0,1fr)_30rem] min-[112.5rem]:grid-cols-[minmax(0,1fr)_38rem] min-[144rem]:grid-cols-[minmax(0,1fr)_44rem]">
          <div
            key={resultKey}
            aria-busy={isBusy}
            className={cn(
              "flex min-w-0 flex-col xl:pt-px",
              ARRIVAL_CLASS,
              BUSY_CLASS,
            )}
          >
            <div className="flex h-72 min-h-0 flex-col xl:h-64">{fights}</div>
            {replay}
          </div>
          <div className="flex min-w-0 flex-col xl:sticky xl:top-[calc(var(--page-column-top)-1px)] xl:max-h-[calc(100dvh-var(--page-column-top)+1px)] xl:overflow-y-auto xl:border-t xl:border-l xl:border-border xl:[scrollbar-width:thin]">
            <div
              key={resultKey}
              aria-busy={isBusy}
              className={cn("@container", ARRIVAL_CLASS, BUSY_CLASS)}
            >
              {results}
            </div>
            <div className="min-[100rem]:hidden">{characterStats}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
