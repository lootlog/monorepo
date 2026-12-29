import { CardListSkeleton } from "@lootlog/ui/components/card-list-skeleton";
import { useState } from "react";
import { useSearch } from "@tanstack/react-router";
import { CalendarX2, History, SearchX } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  useListMyReservations,
  type ListMyReservationsStatus,
  type MyReservationsResponseDtoItemsItem,
} from "@lootlog/client/main";

import { EmptyState } from "@lootlog/ui/components/empty-state";
import { ListTileSkeleton } from "@lootlog/ui/components/list-tile-skeleton";
import { ResultsSurface } from "@/components/common/results-surface";
import { KillStatsSearch } from "@/components/common/kill-stats-search";
import { ClearFiltersButton } from "@/components/common/clear-filters-button";
import { PageTabsLayout } from "@/components/layout/page-tabs-layout";
import { ROUTES } from "@/config/routes";
import { StatisticsQueryState } from "@/components/common/statistics-query-state";
import { MyReservationsList } from "./my-reservations-list";
import { MY_RESERVATION_STATUSES } from "./my-reservations-search";
import { normalizeSearchText } from "@lootlog/domain/text-fold";

const matchesSearch = (
  reservation: MyReservationsResponseDtoItemsItem,
  search: string,
) =>
  [reservation.spotName, reservation.sourceOrganization.name].some((name) =>
    normalizeSearchText(name).includes(search),
  );

export function MyReservations() {
  const { t } = useTranslation();

  const { status = "upcoming" } = useSearch({
    from: "/_authenticated/@me/reservations",
  });

  const [search, setSearch] = useState("");
  const query = useListMyReservations({ status });

  const isUpcoming = status === "upcoming";
  const normalizedSearch = normalizeSearchText(search);

  const reservations = (query.data?.items ?? []).filter((reservation) =>
    matchesSearch(reservation, normalizedSearch),
  );

  const statusLabel = (value: ListMyReservationsStatus) =>
    t(
      value === "upcoming"
        ? "reservations.my.upcoming"
        : "reservations.my.history",
    );

  const renderEmpty = () =>
    normalizedSearch ? (
      <EmptyState
        fill
        scene="search"
        icon={SearchX}
        title={t("reservations.my.emptyFiltered")}
        description={t("reservations.my.emptyFilteredDescription")}
        action={<ClearFiltersButton onClear={() => setSearch("")} />}
      />
    ) : (
      <EmptyState
        fill
        scene={isUpcoming ? "calendar" : "history"}
        icon={isUpcoming ? CalendarX2 : History}
        title={t(
          isUpcoming
            ? "reservations.my.emptyUpcoming"
            : "reservations.my.emptyHistory",
        )}
        description={t("reservations.my.emptyDescription")}
      />
    );

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PageTabsLayout
        ariaLabel={t("reservations.my.tabsLabel")}
        activeId={status}
        tabs={MY_RESERVATION_STATUSES.map((value) => ({
          id: value,
          label: statusLabel(value),
          href: ROUTES.user.reservations,
          search: { status: value === "upcoming" ? undefined : value },
        }))}
      >
        <h1 className="sr-only">{t("reservations.my.title")}</h1>
        <ResultsSurface
          search={
            <KillStatsSearch
              value={search}
              placeholder={t("reservations.my.filterPlaceholder")}
              onChange={setSearch}
            />
          }
          filtersLabel={t("reservations.my.filterLabel")}
        >
          <StatisticsQueryState
            query={query}
            errorMessage={t("reservations.loadError")}
            loading={
              <div role="status" aria-label={t("common.loading")}>
                <CardListSkeleton
                  rows={6}
                  card={<ListTileSkeleton actions={isUpcoming ? 2 : 0} />}
                />
              </div>
            }
          >
            <MyReservationsList
              reservations={reservations}
              editable={isUpcoming}
              empty={<div className="p-3">{renderEmpty()}</div>}
            />
          </StatisticsQueryState>
        </ResultsSurface>
      </PageTabsLayout>
    </div>
  );
}
