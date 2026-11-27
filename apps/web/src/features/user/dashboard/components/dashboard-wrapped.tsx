import { BandSection } from "@lootlog/ui/components/band-section";
import { ChevronLink } from "@lootlog/ui/components/chevron-link";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { WRAPPED_YEAR } from "@/features/wrapped/wrapped-year";

export const DashboardWrapped = () => {
  const { t } = useTranslation();

  return (
    <BandSection
      id="dashboard-wrapped"
      title={t("statistics.wrapped.title", { year: WRAPPED_YEAR })}
      description={t("statistics.wrapped.description")}
      tiled
      trailing={
        <ChevronLink render=<Link to="/@me/wrapped" />>
          {t("statistics.wrapped.open")}
        </ChevronLink>
      }
    >
      {null}
    </BandSection>
  );
};
