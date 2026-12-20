import { CardListSkeleton } from "@lootlog/ui/components/card-list-skeleton";
import { EmptyState } from "@lootlog/ui/components/empty-state";
import { ResultsSurface } from "@/components/common/results-surface";
import { KillStatsSearch } from "@/components/common/kill-stats-search";
import { FilterPopover } from "@lootlog/ui/components/filter-popover";
import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { AlertCircle, ListFilter } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useListReservationSpots } from "@lootlog/client/main";

import { ScrollArea } from "@lootlog/ui/components/scroll-area";
import { ViewModeToggle } from "@lootlog/ui/components/view-mode-toggle";
import { useGuildId } from "@/hooks/context/use-guild-id";
import { useViewMode } from "@/hooks/use-view-mode";
import { ReservationCard } from "./reservation-card";
import { ReservationCardSkeleton } from "./reservation-card-skeleton";
import {
  getReservationCollectionClassName,
  RESERVATIONS_GRID_MEDIA_QUERY,
  RESERVATIONS_VIEW_MODE_KEY,
} from "./reservation-collection-layout";
import {
  getVisibleReservationSpots,
  RESERVATION_FILTERS,
  type ReservationFilter,
} from "./reservation-spots";
import { ReservationsEmptyState } from "./reservations-empty-state";
import { useReservationSpotPinning } from "./use-reservation-spot-pinning";
import { RetryButton } from "@/components/common/retry-button";

export function Reservations() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const guildId = useGuildId() ?? "";
  const [searchValue, setSearchValue] = useState("");

  const [filter, setFilter] = useState<ReservationFilter>("all");

  const { viewMode, setViewMode, canChooseViewMode } = useViewMode(
    RESERVATIONS_VIEW_MODE_KEY,
    "grid",
    RESERVATIONS_GRID_MEDIA_QUERY,
    "grid",
  );

  const spotsQuery = useListReservationSpots(
    { guildId },
    { query: { enabled: Boolean(guildId), staleTime: 30_000 } },
  );

  const { isPinning, isSpotPinning, changePin } =
    useReservationSpotPinning(guildId);

  const normalizedSearch = searchValue.trim();

  const sortedSpots = getVisibleReservationSpots(
    spotsQuery.data ?? [],
    searchValue,
    filter,
  );

  const clearFilters = () => {
    setSearchValue("");
    setFilter("all");
  };

  const filterLabel = (value: ReservationFilter) =>
    t(`reservations.filters.${value}`);

  const tiles = spotsQuery.isError ? (
    <div className="p-3">
      <EmptyState
        fill
        icon={AlertCircle}
        title={t("reservations.error.title")}
        description={t("reservations.error.description")}
        action={
          <RetryButton
            onRetry={() => spotsQuery.refetch()}
            isRetrying={spotsQuery.isFetching}
          />
        }
      />
    </div>
  ) : spotsQuery.isPending ? (
    <div aria-hidden="true" className="overflow-hidden">
      <CardListSkeleton
        rows={8}
        className={getReservationCollectionClassName(viewMode)}
        card={<ReservationCardSkeleton viewMode={viewMode} />}
      />
    </div>
  ) : sortedSpots.length === 0 ? (
    <ReservationsEmptyState
      isFiltered={Boolean(normalizedSearch) || filter !== "all"}
      onClearFilters={clearFilters}
    />
  ) : (
    <div className="overflow-hidden">
      <div className={getReservationCollectionClassName(viewMode)}>
        {sortedSpots.map((spot) => (
          <ReservationCard
            key={spot.id}
            spot={spot}
            viewMode={viewMode}
            pinDisabled={isPinning}
            pinPending={isSpotPinning(spot.id)}
            onPinChange={(isPinned) => changePin(spot.id, isPinned)}
            onOpen={() =>
              navigate({
                to: "/$guildId/reservations/$reservationId",
                params: { guildId, reservationId: spot.id },
              })
            }
          />
        ))}
      </div>
    </div>
  );

  return (
    <div className="flex h-full min-h-0 flex-col">
      <h1 className="sr-only">{t("layout.navigation.reservations")}</h1>
      <ScrollArea data-under-top-bar className="min-h-0 flex-1">
        <ResultsSurface
          search={
            <KillStatsSearch
              value={searchValue}
              placeholder={t("reservations.filterPlaceholder")}
              onChange={setSearchValue}
            />
          }
          filters={
            <>
              <FilterPopover
                options={RESERVATION_FILTERS.filter(
                  (value) => value !== "all",
                ).map((value) => ({ value, label: filterLabel(value) }))}
                value={filter === "all" ? undefined : filter}
                onValueChange={(value) =>
                  setFilter(value === filter ? "all" : value)
                }
                placeholder={t("reservations.filters.chip")}
                icon={ListFilter}
                showSearch={false}
                active={filter !== "all"}
              />
              {canChooseViewMode && (
                <ViewModeToggle
                  value={viewMode}
                  onChange={setViewMode}
                  listLabel={t("reservations.view.list")}
                  gridLabel={t("reservations.view.grid")}
                />
              )}
            </>
          }
          filtersLabel={t("reservations.filters.label")}
          chips={
            filter === "all"
              ? []
              : [
                  {
                    id: filter,
                    label: filterLabel(filter),
                    onRemove: () => setFilter("all"),
                  },
                ]
          }
          clearFiltersLabel={t("common.actions.clearFilters")}
          onClearFilters={clearFilters}
        >
          {tiles}
        </ResultsSurface>
      </ScrollArea>
    </div>
  );
}
