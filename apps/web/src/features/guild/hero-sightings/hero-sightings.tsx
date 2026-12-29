import { normalizeSearchText } from "@lootlog/domain/text-fold";
import { CreateButton } from "@/components/common/create-button";

import type { HeroSightingResponseDto } from "@lootlog/client/main";
import { Button } from "@lootlog/ui/components/button";
import { TOOLBAR_BUTTON } from "@/components/common/toolbar-button";
import { AlertCircle, History, Radar, SearchX } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { EmptyState } from "@lootlog/ui/components/empty-state";
import { ResultsSurface } from "@/components/common/results-surface";
import { useGuildPermissions } from "@/hooks/api/use-guild-permissions";
import { KillStatsSearch } from "@/components/common/kill-stats-search";
import { useMinuteTimestamp } from "@/hooks/utils/use-minute-timestamp";
import {
  HeroSightingHistoryDialog,
  type HeroSightingHistoryTarget,
} from "./hero-sighting-history-dialog";
import { HeroSightingAddDialog } from "./hero-sighting-add-dialog";
import { findHeroSightingTimer } from "./find-timer-hero-sighting";
import { canClaimHeroSightings } from "@/lib/hero-sightings-permissions";
import {
  collectKnownHeroes,
  isHeroSightingArchived,
} from "@lootlog/domain/hero-sightings";
import { HeroSightingsBoard } from "./hero-sightings-board";
import { HeroSightingsResultsSkeleton } from "./hero-sightings-results-skeleton";
import { useGuildHeroSightings } from "./use-guild-hero-sightings";
import { useGuildHeroTimers } from "./use-guild-hero-timers";
import { useGuildTimers } from "@/features/guild/timers/use-guild-timers";
import { useTimerDisplaySettings } from "@/features/guild/timers/use-timer-display-settings";
import { RetryButton } from "@/components/common/retry-button";
import { ClearFiltersButton } from "@/components/common/clear-filters-button";
import { QueryErrorNotice } from "@/components/common/query-error-notice";

export const HeroSightings = () => {
  const { t } = useTranslation();
  const now = useMinuteTimestamp();
  const [showOlder, setShowOlder] = useState(false);
  const [search, setSearch] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const { data: accessPolicy } = useGuildPermissions();
  const canAdd = canClaimHeroSightings(accessPolicy);

  const [historyTarget, setHistoryTarget] =
    useState<HeroSightingHistoryTarget | null>(null);

  const { world, sightings, isPending, isError, isFetching, refetch } =
    useGuildHeroSightings();

  const { removeTimerAfterMs, countdownMode } = useTimerDisplaySettings();
  const { timers } = useGuildTimers(removeTimerAfterMs);
  const heroTimers = useGuildHeroTimers();

  const normalizedSearch = normalizeSearchText(search);

  const matching = (sightings ?? [])
    .filter(
      (sighting) =>
        normalizeSearchText(sighting.hero.name).includes(normalizedSearch) ||
        normalizeSearchText(sighting.mapName).includes(normalizedSearch),
    )
    .map((sighting) => ({
      sighting,
      timer: findHeroSightingTimer(timers, sighting),
    }));

  const visible = matching
    .filter(
      ({ sighting, timer }) =>
        showOlder || !isHeroSightingArchived(sighting, now, timer),
    )
    .sort(
      ({ sighting: a }, { sighting: b }) =>
        Date.parse(b.closedAt ?? b.lastSeenAt) -
        Date.parse(a.closedAt ?? a.lastSeenAt),
    );

  const openHistory = (sighting: HeroSightingResponseDto) =>
    setHistoryTarget({ world: sighting.world, hero: sighting.hero });

  const retryButton = (
    <RetryButton onRetry={() => refetch()} isRetrying={isFetching} />
  );

  const renderResults = () => {
    if (isError && sightings === undefined) {
      return (
        <div className="p-3">
          <EmptyState
            fill
            icon={AlertCircle}
            title={t("heroSightings.loadError")}
            action={retryButton}
          />
        </div>
      );
    }

    if (isPending) return <HeroSightingsResultsSkeleton />;

    if (visible.length === 0 && matching.length > 0) {
      return (
        <div className="p-3">
          <EmptyState
            fill
            scene="history"
            icon={History}
            title={t("heroSightings.noRecent")}
            action={
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowOlder(true)}
              >
                {t("heroSightings.showOlderCount", { count: matching.length })}
              </Button>
            }
          />
        </div>
      );
    }

    if (visible.length === 0) {
      return (
        <div className="p-3">
          {normalizedSearch ? (
            <EmptyState
              fill
              scene="search"
              icon={SearchX}
              title={t("heroSightings.noResults")}
              description={t("heroSightings.noResultsDescription")}
              action={<ClearFiltersButton onClear={() => setSearch("")} />}
            />
          ) : (
            <EmptyState
              fill
              scene="map"
              icon={Radar}
              title={t("heroSightings.empty")}
              description={t("heroSightings.emptyDescription")}
              action={
                canAdd ? (
                  <CreateButton onClick={() => setIsAdding(true)}>
                    {t("heroSightings.add.open")}
                  </CreateButton>
                ) : undefined
              }
            />
          )}
        </div>
      );
    }

    return (
      <HeroSightingsBoard
        sightings={visible}
        heroTimers={heroTimers}
        now={now}
        countdownMode={countdownMode}
        removeTimerAfterMs={removeTimerAfterMs}
        showWorld={world === null}
        onOpenHistory={openHistory}
      />
    );
  };

  return (
    <>
      <h1 className="sr-only">{t("heroSightings.title")}</h1>
      <ResultsSurface
        search={
          <KillStatsSearch
            value={search}
            placeholder={t("heroSightings.searchPlaceholder")}
            onChange={setSearch}
          />
        }
        scrollResetKey={`${normalizedSearch}:${showOlder}:${world}`}
        createAction={
          <>
            <Button
              type="button"
              {...TOOLBAR_BUTTON}
              className="max-md:size-11 max-md:p-0"
              title={t("heroSightings.showOlder")}
              aria-pressed={showOlder}
              data-active={showOlder || undefined}
              onClick={() => setShowOlder(!showOlder)}
            >
              <History aria-hidden="true" />
              <span className="max-md:sr-only">
                {t("heroSightings.showOlder")}
              </span>
            </Button>
            {canAdd && (
              <CreateButton toolbar onClick={() => setIsAdding(true)}>
                {t("heroSightings.add.open")}
              </CreateButton>
            )}
          </>
        }
        filtersLabel={t("heroSightings.filtersLabel")}
      >
        {isError && sightings !== undefined && (
          <QueryErrorNotice
            message={t("heroSightings.refreshError")}
            onRetry={() => refetch()}
            isRetrying={isFetching}
          />
        )}
        {renderResults()}
      </ResultsSurface>
      <HeroSightingHistoryDialog
        target={historyTarget}
        timers={timers}
        onClose={() => setHistoryTarget(null)}
      />
      {canAdd && (
        <HeroSightingAddDialog
          open={isAdding}
          onOpenChange={setIsAdding}
          knownHeroes={collectKnownHeroes(sightings ?? [], heroTimers)}
        />
      )}
    </>
  );
};
