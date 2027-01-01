import { useNavigate, useSearch } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { cn } from "cn";
import {
  type UserKillAnalyticsResponseDtoMeta,
  useGetUserKillAnalytics,
  useGetUserKillStats,
} from "@lootlog/client/main";
import { FilterBar } from "@/components/common/filter-bar";
import { PageTabsLayout } from "@/components/layout/page-tabs-layout";
import { StatisticsQueryState } from "@/components/common/statistics-query-state";
import { STATISTICS_TABS, type StatisticsSearch } from "./statistics-search";
import { useStatisticsSortFilter } from "./use-statistics-sort";
import { StatisticsBarSearch } from "./statistics-bar-search";
import { STATISTICS_PREVIEW_SIZE } from "./statistics-top-npcs";
import { StatisticsContent } from "./statistics-content";
import { StatisticsLoots } from "./statistics-loots";
import { StatisticsLegendsTab } from "./statistics-legends-tab";
import { StatisticsTabSkeleton } from "./statistics-tab-skeleton";
import {
  StatisticsFilters,
  type StatisticsFiltersProps,
} from "./statistics-filters";
import { countActiveStatisticsFilters } from "./count-active-statistics-filters";
import { StatisticsStackedFilters } from "./statistics-stacked-filters";
import { StatisticsCharacterHistoryNote } from "./statistics-character-history-note";
import {
  addDays,
  getLocalDate,
  MARGONEM_TIME_ZONE,
  toUtcDateFromLocal,
} from "@lootlog/datetime";

function hasComparisonHistory(
  meta: UserKillAnalyticsResponseDtoMeta,
  days: number,
) {
  if (meta.coverage === "unavailable") return false;

  if (!meta.characterId && meta.coverage === "complete") return true;

  if (!meta.trackedSince) return false;

  const end = getLocalDate(new Date(meta.endDate), MARGONEM_TIME_ZONE);
  const start = addDays(end, 1 - 2 * days);

  return (
    new Date(meta.trackedSince) <=
    toUtcDateFromLocal(start, 0, 0, MARGONEM_TIME_ZONE)
  );
}

function useStatisticsWorlds(selectedWorld: StatisticsSearch["world"]) {
  const lifetime = useGetUserKillStats();
  const worlds = lifetime.data?.worlds ?? [];

  return selectedWorld && !worlds.includes(selectedWorld)
    ? [...worlds, selectedWorld]
    : worlds;
}

export function Statistics() {
  const { t } = useTranslation();
  const search = useSearch({ from: "/_authenticated/@me/statistics" });
  const navigate = useNavigate({ from: "/@me/statistics" });
  const isMonsters = search.tab === "monsters";
  const isLoots = search.tab === "loots" || search.tab === "legends";

  const sort = useStatisticsSortFilter(search);

  const update = (changes: Partial<StatisticsSearch>) => {
    void navigate({ search: (current) => ({ ...current, ...changes }) });
  };

  const analytics = useGetUserKillAnalytics(
    {
      days: search.days,
      world: search.world,
      characterId: search.characterId,
      npcLimit: isMonsters ? undefined : STATISTICS_PREVIEW_SIZE,
      npcType: isMonsters ? search.npcType : undefined,
    },
    {
      query: {
        staleTime: 30_000,
        enabled: !isLoots,
        placeholderData: undefined,
      },
    },
  );

  const worlds = useStatisticsWorlds(search.world);
  const data = analytics.data;

  const inset =
    data === undefined
      ? analytics.isError
      : data.meta.coverage === "unavailable";

  const filterProps: StatisticsFiltersProps = {
    lootSearch: isLoots && !search.characterId ? search : undefined,
    world: search.world,
    worlds,
    onWorldChange: (world) =>
      update({
        world,
        characterId: world === search.world ? search.characterId : undefined,
      }),
    days: search.days,
    onDaysChange: (days) => update({ days }),
    sort,
    npcType: isMonsters
      ? {
          value: search.npcType,
          onChange: (npcType) => update({ npcType }),
        }
      : undefined,
  };

  return (
    <PageTabsLayout
      ariaLabel={t("statistics.title")}
      activeId={search.tab}
      tabs={STATISTICS_TABS.map((tab) => ({
        id: tab,
        label: t(`statistics.${tab}`),
        href: "/@me/statistics",
        search: { ...search, tab },
      }))}
    >
      <div className="min-w-0">
        <h1 className="sr-only">{t("statistics.title")}</h1>
        <FilterBar
          ariaLabel={t("kills.filters.title")}
          search={
            <StatisticsBarSearch search={search} rankingTab={sort?.tab} />
          }
          stackedFilters={<StatisticsStackedFilters {...filterProps} />}
          activeFilterCount={countActiveStatisticsFilters(filterProps)}
          clearFiltersLabel={t("statistics.clearFilters")}
          onClearFilters={() =>
            update({
              days: 30,
              world: undefined,
              characterId: undefined,
              excludedCharacters: undefined,
              npcType: undefined,
              sort: undefined,
              asc: undefined,
            })
          }
        >
          <StatisticsFilters {...filterProps} />
        </FilterBar>
        {!isLoots && <StatisticsCharacterHistoryNote meta={data?.meta} />}
        {search.tab === "loots" ? (
          <StatisticsLoots search={search} />
        ) : search.tab === "legends" ? (
          <StatisticsLegendsTab search={search} />
        ) : (
          <div className={cn(inset && "p-3")}>
            <StatisticsQueryState
              query={analytics}
              loading={<StatisticsTabSkeleton tab={search.tab} />}
            >
              {data && (
                <StatisticsContent
                  stale={analytics.isError}
                  canCompare={
                    !analytics.isError &&
                    hasComparisonHistory(data.meta, search.days)
                  }
                  tab={search.tab}
                  data={data}
                  search={search}
                />
              )}
            </StatisticsQueryState>
          </div>
        )}
      </div>
    </PageTabsLayout>
  );
}
