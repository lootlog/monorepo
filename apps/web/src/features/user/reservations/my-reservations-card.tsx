import { MyReservationsCardSkeleton } from "@/features/user/reservations/my-reservations-card-skeleton";
import { ChevronLink } from "@lootlog/ui/components/chevron-link";
import { Link } from "@tanstack/react-router";

import { useTranslation } from "react-i18next";
import { useListMyReservations } from "@lootlog/client/main";

import { InlineEmptyState } from "@/components/common/inline-empty-state";
import { BandSection } from "@lootlog/ui/components/band-section";
import { ROUTES } from "@/config/routes";
import { StatisticsQueryState } from "@/components/common/statistics-query-state";
import { MyReservationsList } from "./my-reservations-list";

export function MyReservationsCard() {
  const { t } = useTranslation();
  const query = useListMyReservations({ status: "upcoming" });

  const reservations = query.data?.items.slice(0, 5) ?? [];

  return (
    <BandSection
      id="dashboard-my-reservations-title"
      title={t("reservations.my.title")}
      count={query.data?.items.length || undefined}
      tiled
      trailing={
        <ChevronLink render=<Link to={ROUTES.user.reservations} />>
          {t("reservations.my.showAll")}
        </ChevronLink>
      }
    >
      <StatisticsQueryState
        query={query}
        compact
        errorMessage={t("reservations.loadError")}
        loading={
          <div role="status" aria-label={t("common.loading")}>
            <MyReservationsCardSkeleton />
          </div>
        }
      >
        <MyReservationsList
          reservations={reservations}
          editable
          empty={
            <InlineEmptyState>
              {t("reservations.my.emptyUpcoming")}
            </InlineEmptyState>
          }
        />
      </StatisticsQueryState>
    </BandSection>
  );
}
