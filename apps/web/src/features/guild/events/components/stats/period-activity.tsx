import { useState } from "react";
import { periodResults } from "../../utils/period-results";
import { KillActivityGrid } from "./kill-activity-grid";
import { ActivityReport } from "./activity-report";
import { PeriodComparison } from "./period-comparison";
import { useTranslation } from "react-i18next";
import {
  useListEventRanking,
  type EventOverviewResponseDto,
} from "@lootlog/client/main";
import { Clock, ShieldCheck, Trophy, Users } from "lucide-react";
import { StatsTile } from "@lootlog/ui/components/stats-tile";
import { StatsTileGrid } from "@lootlog/ui/components/stats-tile-grid";
import { BandSection } from "@lootlog/ui/components/band-section";
import { Button } from "@lootlog/ui/components/button";
import { ChevronLink } from "@lootlog/ui/components/chevron-link";
import { Link } from "@tanstack/react-router";
import { QueryErrorNotice } from "@/components/common/query-error-notice";
import { formatDuration } from "@/utils/date/format-duration";
import { HeroTabs } from "../shared/hero-tabs";
import { PeriodFilter } from "../shared/period-filter";
import { useRankingScope } from "../../hooks/use-ranking-scope";
import { downloadEventCsv } from "../../utils/event-csv";
import { formatPoints } from "../../utils/format-points";
import { CardListSkeleton } from "@lootlog/ui/components/card-list-skeleton";
import { ListTileSkeleton } from "@lootlog/ui/components/list-tile-skeleton";
import { FilterBar } from "@/components/common/filter-bar";

type Props = {
  routeParams: { guildId: string; eventId: string };
  event: EventOverviewResponseDto;
  heroId?: string;
  setHeroId: (id?: string) => void;
};

export function PeriodActivity({
  routeParams,
  event,
  heroId,
  setHeroId,
}: Props) {
  const { t } = useTranslation();
  const [compare, setCompare] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [heatmap, setHeatmap] = useState(false);
  const scope = useRankingScope(event);
  const ranking = useListEventRanking(routeParams, scope.bounds);
  const selected = event.heroNpcs.find((hero) => hero.id === heroId);

  const current = periodResults(ranking.data ?? [], selected?.npcName);
  const { rows } = current;

  const exportRows = () =>
    downloadEventCsv("activity", [
      [
        t("events.ranking.player"),
        t("events.period.totalPoints"),
        t("events.statistics.seconds"),
        t("events.statistics.shifts"),
        t("events.kills.monster"),
        t("events.period.label"),
        t("events.statistics.rangeFrom"),
        t("events.statistics.rangeTo"),
      ],
      ...rows.map((row) => [
        row.name,
        row.points,
        row.seconds,
        row.shifts,
        selected?.npcName ?? t("events.statistics.allHeroes"),
        t("events.period." + scope.period),
        scope.bounds?.from,
        scope.bounds?.to,
      ]),
    ]);

  return (
    <div className="min-w-0">
      <FilterBar
        search={
          event.heroNpcs.length > 1 && (
            <HeroTabs
              placement="page"
              heroes={event.heroNpcs}
              includeAll
              value={heroId}
              onValueChange={setHeroId}
            />
          )
        }
      >
        <PeriodFilter event={event} scope={scope} />
        {scope.previous && (
          <Button
            variant="chip"
            aria-pressed={compare}
            onClick={() => setCompare(!compare)}
          >
            {t("events.statistics.compare")}
          </Button>
        )}
        <Button
          variant="chip"
          aria-expanded={heatmap}
          onClick={() => setHeatmap(!heatmap)}
        >
          {t("events.statistics.heatmap")}
        </Button>
      </FilterBar>
      <BandSection
        id="statistics-period"
        title={t("events.statistics.period")}
        tiled
      >
        {ranking.isLoading ? (
          <CardListSkeleton rows={5} card={<ListTileSkeleton media="none" />} />
        ) : ranking.error ? (
          <QueryErrorNotice
            message={t("events.ranking.error")}
            onRetry={() => void ranking.refetch()}
          />
        ) : (
          <>
            <StatsTileGrid className="sm:grid-cols-2 xl:grid-cols-4">
              <StatsTile
                icon={Users}
                label={t("events.participants.title")}
                value={rows.length}
              />
              <StatsTile
                icon={Trophy}
                label={t("events.kills.kpiPoints")}
                value={formatPoints(current.points)}
              />
              <StatsTile
                icon={Clock}
                label={t("events.kills.kpiTotalTime")}
                value={formatDuration(current.seconds, "human")}
              />
              <StatsTile
                icon={ShieldCheck}
                label={t("events.statistics.shifts")}
                value={rows.reduce((sum, row) => sum + row.shifts, 0)}
              />
            </StatsTileGrid>
            {compare && scope.previous && (
              <PeriodComparison
                bounds={scope.previous}
                target={selected?.npcName}
                current={current}
                params={routeParams}
              />
            )}
            {heatmap && (
              <KillActivityGrid
                key={JSON.stringify([heroId, scope.bounds])}
                params={routeParams}
                heroId={heroId}
                bounds={scope.bounds}
              />
            )}
          </>
        )}
      </BandSection>
      <ActivityReport
        params={routeParams}
        target={selected?.npcName}
        query={{ heroId, ...scope.bounds }}
      />
      {rows.length > 0 && !ranking.error && (
        <BandSection
          id="statistics-players"
          title={t("events.statistics.players")}
          tiled
          trailing={
            <Button variant="chip" size="sm" onClick={exportRows}>
              {t("events.statistics.csv")}
            </Button>
          }
        >
          {(expanded ? rows : rows.slice(0, 5)).map((row) => (
            <div
              key={row.id}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 border-b p-3 text-sm tabular-nums sm:px-4 xl:grid-cols-4"
            >
              <ChevronLink
                className="min-w-0"
                render={
                  <Link
                    to="/$guildId/events/$eventId/members/$memberId"
                    params={{ ...routeParams, memberId: String(row.id) }}
                  />
                }
              >
                <span className="truncate">{row.name}</span>
              </ChevronLink>
              <span className="max-xl:text-right max-xl:font-semibold">
                {t("events.statistics.points", {
                  points: formatPoints(row.points),
                })}
              </span>
              <span className="max-xl:text-xs max-xl:text-muted-foreground">
                {t("events.statistics.shifts")} · {row.shifts}
              </span>
              <span className="max-xl:text-right max-xl:text-xs max-xl:text-muted-foreground">
                {formatDuration(row.seconds, "human")}
              </span>
            </div>
          ))}
          {rows.length > 5 && (
            <Button
              size="sm"
              variant="outline"
              className="m-3 sm:mx-4"
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
            >
              {t(
                expanded
                  ? "events.statistics.fewer"
                  : "events.statistics.allPlayers",
                { count: rows.length },
              )}
            </Button>
          )}
        </BandSection>
      )}
    </div>
  );
}
