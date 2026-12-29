import { EmptyState } from "@lootlog/ui/components/empty-state";
import type { FilterChip } from "@/components/common/filter-chip-list";
import { AlertCircle, SearchX, Swords } from "lucide-react";
import { useTranslation } from "react-i18next";
import { RetryButton } from "@/components/common/retry-button";
import { ClearFiltersButton } from "@/components/common/clear-filters-button";

type BattlesTableEmptyProps = {
  hasError: boolean;
  isRetrying: boolean;
  onRetry?: () => void;
  activeFilterChips?: FilterChip[];
  onClearFilters?: () => void;
  paginated: boolean;
};

export const BattlesTableEmpty = ({
  hasError,
  isRetrying,
  onRetry,
  activeFilterChips = [],
  onClearFilters,
  paginated,
}: BattlesTableEmptyProps) => {
  const { t } = useTranslation();

  const layout = paginated
    ? { fill: true }
    : { compact: true, className: "min-h-48" };

  return (
    <div className="p-3">
      {hasError ? (
        <EmptyState
          icon={AlertCircle}
          title={t("battlePanel.list.loadError")}
          {...layout}
          action={
            onRetry && <RetryButton onRetry={onRetry} isRetrying={isRetrying} />
          }
        />
      ) : onClearFilters && activeFilterChips.length > 0 ? (
        <EmptyState
          scene="search"
          icon={SearchX}
          title={t("battlePanel.list.noResults")}
          description={t("battlePanel.list.noResultsDescription")}
          {...layout}
          action={<ClearFiltersButton onClear={onClearFilters} />}
        />
      ) : (
        <EmptyState
          scene="battle"
          icon={Swords}
          title={t("battlePanel.list.empty")}
          description={t("battlePanel.list.emptyDescription")}
          {...layout}
        />
      )}
    </div>
  );
};
