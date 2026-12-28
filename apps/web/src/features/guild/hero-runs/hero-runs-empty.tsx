import { EmptyState } from "@lootlog/ui/components/empty-state";
import { Footprints, SearchX } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ClearFiltersButton } from "@/components/common/clear-filters-button";

type HeroRunsEmptyProps = {
  title: string;
  description?: string;
  isFiltered: boolean;
  onClear: () => void;
};

export const HeroRunsEmpty = ({
  title,
  description,
  isFiltered,
  onClear,
}: HeroRunsEmptyProps) => {
  const { t } = useTranslation();

  return (
    <div className="p-3">
      {isFiltered ? (
        <EmptyState
          fill
          scene="search"
          icon={SearchX}
          title={t("heroSightings.noResults")}
          description={t("heroSightings.noResultsDescription")}
          action={<ClearFiltersButton onClear={onClear} />}
        />
      ) : (
        <EmptyState
          fill
          scene="map"
          icon={Footprints}
          title={title}
          description={description ?? t("heroRuns.emptyDescription")}
        />
      )}
    </div>
  );
};
