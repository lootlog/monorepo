import type { ReactNode } from "react";
import { EquipmentSetCharacter } from "./equipment-set-character";
import { EquipmentSetDoll } from "./equipment-set-doll";

type EquipmentSetLayoutProps = {
  sidebar: ReactNode;
  children: ReactNode;
};

export function EquipmentSetLayout({
  sidebar,
  children,
}: EquipmentSetLayoutProps) {
  return (
    <div className="grid items-start xl:grid-cols-[20rem_minmax(0,1fr)]">
      <aside className="border-b border-border xl:sticky xl:top-(--page-column-top) xl:h-[calc(100dvh-var(--page-column-top))] xl:overflow-y-auto xl:border-r xl:border-b-0 xl:[scrollbar-width:thin]">
        <div className="grid gap-3 px-3 py-4 sm:px-4 sm:max-xl:grid-cols-[19rem_minmax(0,1fr)] sm:max-xl:gap-x-4">
          <EquipmentSetCharacter className="sm:max-xl:col-start-1" />
          <EquipmentSetDoll className="justify-self-center sm:max-xl:col-start-1" />
          <div className="border-t border-border/70 pt-3 sm:max-xl:col-start-2 sm:max-xl:row-span-2 sm:max-xl:row-start-1 sm:max-xl:border-t-0 sm:max-xl:border-l sm:max-xl:pt-0 sm:max-xl:pl-4">
            {sidebar}
          </div>
        </div>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
