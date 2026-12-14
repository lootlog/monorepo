import type { ReactNode } from "react";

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
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-3 pt-3">
      {fighters}
      <div className="flex items-center justify-center py-4">{emptyState}</div>
      {characterStats}
    </div>
  );
}
