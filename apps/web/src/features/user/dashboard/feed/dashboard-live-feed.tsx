import { useEffect, useEffectEvent, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ArrowUp,
  Pause,
  Play,
  Radio,
  SearchX,
  SlidersHorizontal,
} from "lucide-react";
import { DEFAULT_ACTIVITY_FEED_SETTINGS } from "@lootlog/domain/activity-feed";
import { Button } from "@lootlog/ui/components/button";
import { getPrefersReducedMotion } from "@lootlog/ui/hooks/use-prefers-reduced-motion";
import { LiveFeedSkeleton } from "./live-feed-skeleton";
import { EmptyState } from "@lootlog/ui/components/empty-state";
import { BandSection } from "@lootlog/ui/components/band-section";
import { FilterCount } from "@lootlog/ui/components/filter-count";
import { FiltersOverlay } from "@/components/filters/filters-overlay";
import { RESULTS_TABLE_MEDIA_QUERY } from "@/components/common/page-sticky-table-header";
import { useMediaQuery } from "usehooks-ts";
import { useMinuteTimestamp } from "@/hooks/utils/use-minute-timestamp";
import { useLiveFeed } from "./use-live-feed";
import { useActivityFeedSettings } from "./use-activity-feed-settings";
import { LiveFeedSections } from "./live-feed-sections";
import { LiveFeedFilters } from "./live-feed-filters";
import { LiveFeedShowOlder } from "./live-feed-show-older";
import {
  FEED_WINDOW_MS,
  groupFeedItems,
  isGroupVisible,
} from "./live-feed-state";
import { ClearFiltersButton } from "@/components/common/clear-filters-button";
import { QueryErrorNotice } from "@/components/common/query-error-notice";

const VISIBLE_GROUPS = 8;

const foldGroups = <T,>(
  groups: T[],
  { isWide, expanded }: { isWide: boolean; expanded: boolean },
) => {
  const folds = !isWide && groups.length > VISIBLE_GROUPS;

  return {
    folds,
    shownGroups: folds && !expanded ? groups.slice(0, VISIBLE_GROUPS) : groups,
  };
};

export function DashboardLiveFeed() {
  const { t } = useTranslation();
  const titleId = useId();
  const { settings, isReady, canSave, update } = useActivityFeedSettings();

  const { state, setAtTop, applyPending, refresh } = useLiveFeed({
    filters: settings,
    paused: settings.paused,
    ready: isReady,
  });

  const paused = settings.paused;
  const [filtersOpen, setFiltersOpen] = useState(false);
  const isWide = useMediaQuery(RESULTS_TABLE_MEDIA_QUERY);
  const top = useRef<HTMLDivElement>(null);
  const now = useMinuteTimestamp();

  const handleVisibility = useEffectEvent((visible: boolean) =>
    setAtTop(visible),
  );

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- IntersectionObserver that tracks whether the feed top is on screen
  useEffect(() => {
    const target = top.current;

    if (!target || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver((entries) => {
      const entry = entries[0];

      if (entry) handleVisibility(entry.isIntersecting);
    });

    observer.observe(target);

    return () => observer.disconnect();
  }, []);

  const groups = groupFeedItems(
    state.items?.filter(
      (item) => new Date(item.occurredAt).getTime() >= now - FEED_WINDOW_MS,
    ) ?? [],
  ).filter((group) => isGroupVisible(group, settings));

  const [expanded, setExpanded] = useState(false);
  const { folds, shownGroups } = foldGroups(groups, { isWide, expanded });

  const activeFilterCount = [
    settings.excludedGuildIds.length > 0,
    settings.excludedNpcCategories.length > 0,
    settings.withLootOnly,
  ].filter(Boolean).length;

  const isFiltered = activeFilterCount > 0;

  const clearFilters = () =>
    update({
      excludedGuildIds: DEFAULT_ACTIVITY_FEED_SETTINGS.excludedGuildIds,
      excludedNpcCategories:
        DEFAULT_ACTIVITY_FEED_SETTINGS.excludedNpcCategories,
      withLootOnly: DEFAULT_ACTIVITY_FEED_SETTINGS.withLootOnly,
    });

  const showPending = () => {
    applyPending();
    top.current?.scrollIntoView({
      block: "center",
      behavior: getPrefersReducedMotion() ? "auto" : "smooth",
    });
  };

  return (
    <BandSection
      id={titleId}
      title={t("statistics.feedTitle")}
      tiled
      trailing={
        <div className="flex items-center gap-1">
          <Button
            size="icon-sm"
            variant="ghost"
            disabled={!canSave}
            aria-label={t(
              paused
                ? "statistics.feedResumeAction"
                : "statistics.feedPauseAction",
            )}
            title={t(
              paused
                ? "statistics.feedResumeAction"
                : "statistics.feedPauseAction",
            )}
            onClick={() => update({ paused: !paused })}
          >
            {paused ? (
              <Play className="size-4" aria-hidden />
            ) : (
              <Pause className="size-4" aria-hidden />
            )}
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            className="relative"
            disabled={!canSave}
            aria-label={
              isFiltered
                ? `${t("common.filters.title")}. ${t("common.filters.activeCount", { count: activeFilterCount })}`
                : t("common.filters.title")
            }
            title={t("common.filters.title")}
            onClick={() => setFiltersOpen(true)}
          >
            <SlidersHorizontal className="size-4" aria-hidden />
            <FilterCount count={activeFilterCount} variant="corner" />
          </Button>
        </div>
      }
    >
      <FiltersOverlay
        open={filtersOpen}
        onOpenChange={setFiltersOpen}
        title={t("statistics.feedFilters")}
        activeFilterCount={activeFilterCount}
        onClear={clearFilters}
      >
        <LiveFeedFilters
          settings={settings}
          disabled={!canSave}
          onChange={update}
        />
      </FiltersOverlay>
      <div
        aria-live="polite"
        className="pointer-events-none sticky top-[calc(var(--page-sticky-top)+var(--filter-bar-height,0px)+3rem)] z-10 flex h-0 justify-center"
      >
        {state.pending && !paused && (
          <Button className="pointer-events-auto" onClick={showPending}>
            <ArrowUp className="size-4" aria-hidden />
            {t("statistics.feedNew")}
          </Button>
        )}
      </div>
      {state.isError && (
        <QueryErrorNotice
          message={t("statistics.feedError")}
          onRetry={paused ? undefined : refresh}
          isRetrying={state.isFetching}
        />
      )}
      <div aria-busy={state.isFetching} className="@container">
        <div ref={top} className="h-px shrink-0" aria-hidden />
        {state.items === undefined ? (
          !state.isError && <LiveFeedSkeleton />
        ) : (
          <>
            {groups.length === 0 &&
              !state.isError &&
              (isFiltered ? (
                <EmptyState
                  icon={SearchX}
                  title={t("statistics.feedNoResults")}
                  description={t("statistics.feedNoResultsDescription")}
                  fill={isWide}
                  compact={!isWide}
                  action={
                    canSave ? (
                      <ClearFiltersButton onClear={clearFilters} />
                    ) : undefined
                  }
                />
              ) : (
                <EmptyState
                  icon={Radio}
                  title={t("statistics.feedEmpty")}
                  fill={isWide}
                  compact={!isWide}
                />
              ))}
            <LiveFeedSections
              titleId={titleId}
              groups={shownGroups}
              animatedKeys={state.animatedKeys}
              now={now}
            />
            {folds && (
              <LiveFeedShowOlder
                expanded={expanded}
                hiddenCount={groups.length - VISIBLE_GROUPS}
                onToggle={() => setExpanded(!expanded)}
              />
            )}
          </>
        )}
      </div>
    </BandSection>
  );
}
