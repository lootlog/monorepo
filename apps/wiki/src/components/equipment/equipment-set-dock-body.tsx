import type { ComponentType, ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLink } from "@lootlog/ui/components/chevron-link";
import { t } from "@/i18n/messages";
import { EquipmentSetActions } from "./equipment-set-actions";
import { EquipmentSetPanel } from "./equipment-set-panel";
import { EquipmentSetStats } from "./equipment-set-stats";
import { SetComparisonSwitch } from "./set-comparison-switch";

type EquipmentSetDockBodyProps = {
  titleAs: ComponentType<{ className?: string; children?: ReactNode }>;
  count: ReactNode;
};

export function EquipmentSetDockBody({
  titleAs: Title,
  count,
}: EquipmentSetDockBodyProps) {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 p-5 md:p-6">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 md:pr-8">
        <Title className="flex flex-1 items-baseline gap-2 text-base font-semibold whitespace-nowrap text-foreground">
          {t("equipment.title")}
          {count}
        </Title>
        <EquipmentSetActions compact />
        <ChevronLink render={<Link to="/set" />}>
          {t("setLayout.openPage")}
        </ChevronLink>
      </div>
      <div className="lg:hidden">
        <SetComparisonSwitch />
      </div>
      <div className="grid items-start gap-5 md:grid-cols-[19rem_minmax(0,1fr)] md:gap-8">
        <EquipmentSetPanel />
        <EquipmentSetStats />
      </div>
    </div>
  );
}
