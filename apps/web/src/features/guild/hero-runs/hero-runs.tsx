import { GetHeroRunRankingWeek } from "@lootlog/client/main";
import { LIST_TILE_INSET_CLASS } from "@lootlog/ui/lib/list-tile";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { cn } from "cn";
import { useTranslation } from "react-i18next";
import { PillToggleGroup } from "@/components/common/pill-toggle-group";
import { HeroRunsHistory } from "./hero-runs-history";
import { HeroRunsNow } from "./hero-runs-now";
import { HeroRunsRanking } from "./hero-runs-ranking";
import { HERO_RUN_VIEWS, type HeroRunView } from "./hero-runs-search";

const ROUTE_ID = "/_authenticated/$guildId/hero-sightings/runs";

export const HeroRuns = () => {
  const { t } = useTranslation();
  const { view = "now", week = "CURRENT" } = useSearch({ from: ROUTE_ID });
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
      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-2 border-b border-border py-2",
          LIST_TILE_INSET_CLASS,
        )}
      >
        <PillToggleGroup
          label={t("heroRuns.views.label")}
          value={view}
          options={HERO_RUN_VIEWS.map((value) => ({
            value,
            label: t(`heroRuns.views.${value}`),
          }))}
          onValueChange={showView}
        />
        {view === "ranking" && (
          <PillToggleGroup
            label={t("heroRuns.ranking.weekLabel")}
            value={week}
            options={Object.values(GetHeroRunRankingWeek).map((value) => ({
              value,
              label: t(`heroRuns.ranking.week.${value}`),
            }))}
            onValueChange={showWeek}
          />
        )}
      </div>
      {view === "now" && <HeroRunsNow />}
      {view === "history" && <HeroRunsHistory />}
      {view === "ranking" && <HeroRunsRanking week={week} />}
    </>
  );
};
