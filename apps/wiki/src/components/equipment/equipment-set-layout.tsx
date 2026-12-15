import type { ReactNode } from "react";
import { cn } from "cn";
import { EquipmentSetCharacter } from "./equipment-set-character";
import { EquipmentSetDoll } from "./equipment-set-doll";
import { EquipmentSetPanel } from "./equipment-set-panel";

type EquipmentSetLayoutProps = {
  sections?: ReactNode;
  children: ReactNode;
};

export function EquipmentSetLayout({
  sections,
  children,
}: EquipmentSetLayoutProps) {
  return (
    <div
      className={cn(
        "grid items-start",
        sections
          ? "xl:grid-cols-[20rem_minmax(0,1fr)]"
          : "lg:grid-cols-[21rem_minmax(0,1fr)]",
      )}
    >
      <aside
        className={cn(
          sections
            ? "border-b border-border xl:sticky xl:top-(--page-column-top) xl:h-[calc(100dvh-var(--page-column-top))] xl:overflow-y-auto xl:border-r xl:border-b-0 xl:[scrollbar-width:thin]"
            : "border-b border-border lg:sticky lg:top-(--page-column-top) lg:h-[calc(100dvh-var(--page-column-top))] lg:overflow-y-auto lg:border-r lg:border-b-0 lg:[scrollbar-width:thin]",
        )}
      >
        {sections ? (
          <div className="grid gap-3 px-3 py-4 sm:px-4 sm:max-xl:grid-cols-[19rem_minmax(0,1fr)] sm:max-xl:gap-x-4">
            <EquipmentSetCharacter className="sm:max-xl:col-start-1" />
            <EquipmentSetDoll className="justify-self-center sm:max-xl:col-start-1" />
            <div className="border-t border-border/70 pt-3 sm:max-xl:col-start-2 sm:max-xl:row-span-2 sm:max-xl:row-start-1 sm:max-xl:border-t-0 sm:max-xl:border-l sm:max-xl:pt-0 sm:max-xl:pl-4">
              {sections}
            </div>
          </div>
        ) : (
          <EquipmentSetPanel className="px-3 py-4 sm:px-4" />
        )}
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
