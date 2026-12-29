import { ClearFiltersButton } from "@/components/common/clear-filters-button";
import { EmptyState } from "@lootlog/ui/components/empty-state";
import { CalendarClock, SearchX } from "lucide-react";
import { useTranslation } from "react-i18next";

type ReservationsEmptyStateProps = {
  isFiltered: boolean;
  onClearFilters: () => void;
};

export function ReservationsEmptyState({
  isFiltered,
  onClearFilters,
}: ReservationsEmptyStateProps) {
  const { t } = useTranslation();

  return (
    <div className="p-3">
      {isFiltered ? (
        <EmptyState
          fill
          scene="search"
          icon={SearchX}
          title={t("reservations.empty.noResults")}
          description={t("reservations.empty.noResultsDescription")}
          action={<ClearFiltersButton onClear={onClearFilters} />}
        />
      ) : (
        <EmptyState
          fill
          scene="calendar"
          icon={CalendarClock}
          title={t("reservations.empty.title")}
        />
      )}
    </div>
  );
}
