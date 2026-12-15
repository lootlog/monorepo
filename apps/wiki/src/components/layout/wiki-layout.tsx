import type { ReactNode } from "react";
import { useMatches } from "@tanstack/react-router";
import { cn } from "cn";
import { EquipmentSetDock } from "@/components/equipment/equipment-set-dock";
import { WikiFooter } from "./wiki-footer";
import { WikiHeader } from "./wiki-header";
import { wikiLayoutOf } from "./wiki-layout-options";

export function WikiLayout({ children }: { children: ReactNode }) {
  const layout = wikiLayoutOf(useMatches());
  const isFullWidth = layout.width === "full";

  const containerClassName = cn(
    "px-4 md:px-6",
    !isFullWidth && "max-w-[80rem]",
  );

  return (
    <div
      data-document-scroll
      className={cn(
        "app-content-frame relative flex min-h-dvh w-full flex-col overflow-x-clip bg-background text-foreground [--page-sticky-top:var(--portal-header-height)]",
        layout.dock && "pb-(--wiki-dock-height) [--wiki-dock-height:4.0625rem]",
      )}
    >
      <WikiHeader />
      <div
        className={cn(
          "mx-auto w-full flex-1",
          containerClassName,
          !isFullWidth && "pb-10",
        )}
      >
        <main
          id="portal-content"
          tabIndex={-1}
          className="min-w-0 outline-none"
        >
          {children}
        </main>
      </div>
      {layout.footer ? (
        <WikiFooter containerClassName={containerClassName} />
      ) : null}
      {layout.dock ? <EquipmentSetDock /> : null}
    </div>
  );
}
