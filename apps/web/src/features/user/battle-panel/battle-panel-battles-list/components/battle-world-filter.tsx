import { FilterPopover } from "@lootlog/ui/components/filter-popover";
import { Globe } from "lucide-react";
import { upperFirst } from "es-toolkit";
import { useTranslation } from "react-i18next";

type BattleWorldFilterProps = {
  worlds: string[];
  value?: string;
  onValueChange: (world: string) => void;
};

export const BattleWorldFilter = ({
  worlds,
  value,
  onValueChange,
}: BattleWorldFilterProps) => {
  const { t } = useTranslation();

  return (
    <FilterPopover
      options={worlds.map((world) => ({
        value: world,
        label: upperFirst(world),
      }))}
      value={value}
      onValueChange={onValueChange}
      placeholder={t("battlePanel.filters.world")}
      icon={Globe}
      width="w-full"
      variant="toolbar"
      active={Boolean(value)}
      searchPlaceholder={t("battlePanel.filters.worldSearchPlaceholder")}
      emptyMessage={t("battlePanel.filters.noWorlds")}
    />
  );
};
