import { AnimatedToggleGroup } from "@lootlog/ui/components/animated-toggle-group";
import { useTranslation } from "react-i18next";

export type StatisticsView = "chart" | "table";

export function StatisticsViewToggle({
  value,
  onValueChange,
}: {
  value: StatisticsView;
  onValueChange: (view: StatisticsView) => void;
}) {
  const { t } = useTranslation();

  return (
    <AnimatedToggleGroup
      size="xs"
      label={t("statistics.view")}
      value={value}
      onValueChange={onValueChange}
      options={[
        { value: "chart", label: t("statistics.chart") },
        { value: "table", label: t("statistics.table") },
      ]}
    />
  );
}
