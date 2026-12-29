import { useTranslation } from "react-i18next";
import { Radio, SearchX } from "lucide-react";
import { EmptyState } from "@lootlog/ui/components/empty-state";
import { ClearFiltersButton } from "@/components/common/clear-filters-button";

type LiveFeedEmptyStateProps = {
  isFiltered: boolean;
  isWide: boolean;
  onClearFilters: (() => void) | undefined;
};

export const LiveFeedEmptyState = ({
  isFiltered,
  isWide,
  onClearFilters,
}: LiveFeedEmptyStateProps) => {
  const { t } = useTranslation();

  return isFiltered ? (
    <EmptyState
      scene="search"
      icon={SearchX}
      title={t("statistics.feedNoResults")}
      description={t("statistics.feedNoResultsDescription")}
      fill={isWide}
      compact={!isWide}
      action={
        onClearFilters ? (
          <ClearFiltersButton onClear={onClearFilters} />
        ) : undefined
      }
    />
  ) : (
    <EmptyState
      scene="history"
      icon={Radio}
      title={t("statistics.feedEmpty")}
      fill={isWide}
      compact={!isWide}
    />
  );
};
