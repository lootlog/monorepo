import type { ReactNode } from "react";
import { useLocation } from "@tanstack/react-router";
import { cn } from "cn";
import { EquipmentSetDock } from "@/components/equipment/equipment-set-dock";
import { WikiFooter } from "./wiki-footer";
import { WikiHeader } from "./wiki-header";

const PAGES_WITHOUT_DOCK = new Set([
  "/",
  "/set",
  "/fight",
  "/build-finder",
  "/build-finder/results",
  "/item-creator",
]);

const FULL_WIDTH_PAGES = new Set([
  "/items",
  "/npcs",
  "/fight",
  "/build-finder",
  "/build-finder/results",
  "/item-creator",
]);

export function WikiLayout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const docksSet = !PAGES_WITHOUT_DOCK.has(pathname);
  const isFullWidth = FULL_WIDTH_PAGES.has(pathname);
  const isHome = pathname === "/";

  const containerClassName = cn(
    "px-4 md:px-6",
    !isFullWidth && "max-w-[100rem]",
  );

  return (
    <div
      className={cn(
        "app-content-frame relative flex min-h-dvh w-full flex-col overflow-x-clip bg-background text-foreground",
        docksSet && "pb-(--wiki-dock-height) [--wiki-dock-height:4.0625rem]",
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
      {isHome ? <WikiFooter containerClassName={containerClassName} /> : null}
      {docksSet ? <EquipmentSetDock /> : null}
    </div>
  );
}
