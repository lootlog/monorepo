import type { ReactNode } from "react";

type FightSidebarProps = {
  fighters: ReactNode;
  characterStats: ReactNode;
};

export function FightSidebar({ fighters, characterStats }: FightSidebarProps) {
  return (
    <div className="flex min-w-0 flex-col min-[100rem]:sticky min-[100rem]:top-(--page-column-top) min-[100rem]:h-[calc(100dvh-var(--page-column-top))] min-[100rem]:overflow-y-auto min-[100rem]:border-r min-[100rem]:border-border min-[100rem]:[scrollbar-width:thin]">
      {fighters}
      <div className="hidden min-[100rem]:block">{characterStats}</div>
    </div>
  );
}
