import { normalizeSearchText } from "@lootlog/domain/text-fold";
import { BandSection } from "@lootlog/ui/components/band-section";
import { Button } from "@lootlog/ui/components/button";
import { groupBy } from "es-toolkit";
import { RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useMinuteTimestamp } from "@/hooks/utils/use-minute-timestamp";
import { HeroRunsEmpty } from "./hero-runs-empty";
import { HeroRunsQueryState } from "./hero-runs-query-state";
import { HeroSpotVisitRow } from "./hero-spot-visit-row";
import { useGuildHeroSpotVisits } from "./use-guild-hero-runs";

export const HeroSpotVisits = ({
  search,
  onClear,
}: {
  search: string;
  onClear: () => void;
}) => {
  const { t } = useTranslation();
  const now = useMinuteTimestamp();
  const query = useGuildHeroSpotVisits();
  const needle = normalizeSearchText(search);

  const visits = (query.data ?? []).filter(({ heroName }) =>
    normalizeSearchText(heroName).includes(needle),
  );

  const groups = groupBy(
    visits,
    ({ world, heroName }) => `${world}:${heroName}`,
  );

  return (
    <HeroRunsQueryState
      query={query}
      errorMessage={t("heroRuns.spots.loadError")}
    >
      <BandSection
        id="hero-spot-visits"
        title={t("heroRuns.spots.title")}
        count={visits.length}
        tiled
        trailing={
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            aria-label={t("heroRuns.spots.refresh")}
            disabled={query.isFetching}
            onClick={() => void query.refetch()}
          >
            <RefreshCw aria-hidden />
          </Button>
        }
      >
        {visits.length === 0 ? (
          <HeroRunsEmpty
            title={t("heroRuns.spots.empty")}
            description={t("heroRuns.spots.description")}
            isFiltered={needle !== ""}
            onClear={onClear}
          />
        ) : (
          <ul>
            {Object.entries(groups).map(([key, rows]) => (
              <HeroSpotVisitRow
                key={key}
                visits={rows}
                showWorld={query.world === null}
                now={now}
              />
            ))}
          </ul>
        )}
      </BandSection>
    </HeroRunsQueryState>
  );
};
