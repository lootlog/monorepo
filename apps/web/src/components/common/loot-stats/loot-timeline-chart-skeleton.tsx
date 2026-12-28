import { useTranslation } from "react-i18next";
import { ChartSection } from "@/components/common/chart-section";

export const LootTimelineChartSkeleton = () => {
  const { t } = useTranslation();

  return (
    <ChartSection title={t("loots.stats.timeline.title")} isLoading>
      {null}
    </ChartSection>
  );
};
