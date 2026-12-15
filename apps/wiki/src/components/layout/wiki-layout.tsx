import type { ReactNode } from "react";
import { useMatches } from "@tanstack/react-router";
import { SidebarProvider } from "@lootlog/ui/components/sidebar";
import { cn } from "cn";
import { EquipmentSetDock } from "@/components/equipment/equipment-set-dock";
import { WikiFooter } from "./wiki-footer";
import { wikiLayoutOf } from "./wiki-layout-options";
import { WikiNavRail } from "./wiki-nav-rail";
import { WikiNavigationSheet } from "./wiki-navigation-sheet";
import { WikiTopBar } from "./wiki-top-bar";

export function WikiLayout({ children }: { children: ReactNode }) {
  const layout = wikiLayoutOf(useMatches());
  const isFullWidth = layout.width === "full";

  const containerClassName = cn(
    "px-4 md:px-6",
    !isFullWidth && "max-w-[80rem]",
  );

  return (
    <SidebarProvider
      keyboardShortcut={false}
      data-document-scroll
      className={cn(
        "app-content-frame relative min-h-dvh overflow-x-clip bg-background text-foreground [--page-sticky-top:var(--portal-header-height)]",
        layout.dock && "pb-(--wiki-dock-height) [--wiki-dock-height:4.0625rem]",
      )}
    >
      <WikiNavRail />
      <WikiNavigationSheet />
      <div className="flex min-w-0 flex-1 flex-col">
        <WikiTopBar />
        <div
          className={cn(
            "mx-auto w-full flex-1",
            containerClassName,
            !isFullWidth && "pb-10",
          )}
        >
          <main
            id="main-content"
            tabIndex={-1}
            className="min-w-0 outline-none"
          >
            {children}
          </main>
        </div>
        {layout.footer ? (
          <WikiFooter containerClassName={containerClassName} />
        ) : null}
      </div>
      {layout.dock ? <EquipmentSetDock /> : null}
    </SidebarProvider>
  );
}
