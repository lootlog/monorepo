import type { ReactNode } from "react";

type FightSidebarProps = {
  fighters: ReactNode;
  characterStats: ReactNode;
};

export function FightSidebar({ fighters, characterStats }: FightSidebarProps) {
  return (
    <div className="flex min-w-0 flex-col gap-3 min-[100rem]:sticky min-[100rem]:top-[7.25rem] min-[100rem]:max-h-[calc(100dvh-8.25rem)] min-[100rem]:overflow-y-auto min-[100rem]:[scrollbar-width:thin]">
      {fighters}
      <div className="hidden min-[100rem]:block">{characterStats}</div>
    </div>
  );
}
