import type { GetHeroRunRankingWeek } from "@lootlog/client/main";
import { AnimatedToggleGroup } from "@lootlog/ui/components/animated-toggle-group";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { KillStatsSearch } from "@/components/common/kill-stats-search";
import { ResultsSurface } from "@/components/common/results-surface";
import { useGuildPermissions } from "@/hooks/api/use-guild-permissions";
import { canViewMemberLocations } from "@/lib/guild-permissions";
import { canViewHeroSightings } from "@/lib/hero-sightings-permissions";
import { HeroSpotVisits } from "./hero-spot-visits";
import { HeroRunsHistory } from "./hero-runs-history";
import { HeroRunsNow } from "./hero-runs-now";
import { HeroRunsRanking } from "./hero-runs-ranking";
import { HERO_RUN_VIEWS, type HeroRunView } from "./hero-runs-search";

const ROUTE_ID = "/_authenticated/$guildId/hero-sightings/runs";

export const HeroRuns = () => {
  const { t } = useTranslation();

  const { view: requested = "now", week = "CURRENT" } = useSearch({
    from: ROUTE_ID,
  });

  const { data: access } = useGuildPermissions();

  const canViewSpots =
    canViewMemberLocations(access) && canViewHeroSightings(access);

  const view = requested === "spots" && !canViewSpots ? "now" : requested;
  const [search, setSearch] = useState("");
  const navigate = useNavigate({ from: "/$guildId/hero-sightings/runs" });

  const showView = (next: HeroRunView) =>
    void navigate({
      search: (previous) => ({
        ...previous,
        view: next === "now" ? undefined : next,
        week: undefined,
      }),
    });

  const showWeek = (next: GetHeroRunRankingWeek) =>
    void navigate({
      search: (previous) => ({
        ...previous,
        week: next === "CURRENT" ? undefined : next,
      }),
    });

  return (
    <>
      <h1 className="sr-only">{t("heroRuns.title")}</h1>
      <ResultsSurface
        filtersLabel={t("heroRuns.filtersLabel")}
        scrollResetKey={`${view}:${week}:${search}`}
        filters={
          <AnimatedToggleGroup
            size="lg"
            className="max-md:w-full"
            label={t("heroRuns.views.label")}
            value={view}
            options={HERO_RUN_VIEWS.filter(
              (value) => value !== "spots" || canViewSpots,
            ).map((value) => ({
              value,
              label: t(`heroRuns.views.${value}`),
            }))}
            onValueChange={showView}
          />
        }
        search={
          view !== "ranking" && (
            <KillStatsSearch
              value={search}
              onChange={setSearch}
              placeholder={t("heroRuns.searchPlaceholder")}
            />
          )
        }
      >
        {view === "now" && (
          <HeroRunsNow search={search} onClear={() => setSearch("")} />
        )}
        {view === "spots" && (
          <HeroSpotVisits search={search} onClear={() => setSearch("")} />
        )}
        {view === "history" && (
          <HeroRunsHistory search={search} onClear={() => setSearch("")} />
        )}
        {view === "ranking" && (
          <HeroRunsRanking week={week} onWeekChange={showWeek} />
        )}
      </ResultsSurface>
    </>
  );
};
