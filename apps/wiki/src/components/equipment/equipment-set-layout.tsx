import type { ReactNode } from "react";
import { cn } from "cn";
import { Card } from "@lootlog/ui/components/card";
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
          ? "gap-3 xl:grid-cols-[20rem_minmax(0,1fr)]"
          : "gap-6 lg:grid-cols-[21rem_minmax(0,1fr)] lg:gap-8",
      )}
    >
      <aside
        className={cn(
          sections
            ? "xl:sticky xl:top-(--set-sticky-top,4.5rem)"
            : "lg:sticky lg:top-(--set-sticky-top,4.5rem)",
        )}
      >
        {sections ? (
          <Card
            variant="flat"
            className="grid gap-3 p-3 sm:max-xl:grid-cols-[19rem_minmax(0,1fr)] sm:max-xl:gap-x-4"
          >
            <EquipmentSetCharacter className="sm:max-xl:col-start-1" />
            <EquipmentSetDoll className="justify-self-center sm:max-xl:col-start-1" />
            <div className="border-t border-border/70 pt-3 sm:max-xl:col-start-2 sm:max-xl:row-span-2 sm:max-xl:row-start-1 sm:max-xl:border-t-0 sm:max-xl:border-l sm:max-xl:pt-0 sm:max-xl:pl-4">
              {sections}
            </div>
          </Card>
        ) : (
          <Card variant="flat" className="gap-0 p-0">
            <EquipmentSetPanel className="p-4" />
          </Card>
        )}
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
