import type { ReactNode } from "react";
import { HorizontalMenu } from "@lootlog/ui/components/horizontal-menu";
import { observeTopBarGlass } from "@lootlog/ui/lib/observe-top-bar-glass";

type PageTabsProps = {
  label: string;
  children: ReactNode;
};

export function PageTabs({ label, children }: PageTabsProps) {
  return (
    <HorizontalMenu
      aria-label={label}
      ref={observeTopBarGlass}
      className="glass-bar sticky top-(--page-sticky-top) z-30 h-11 border-b border-border"
    >
      {children}
    </HorizontalMenu>
  );
}
