import { Capability } from "@lootlog/schema/permissions";
import { useGuildPermissions } from "@/hooks/api/use-guild-permissions";
import { useShowEventAnalytics } from "@lootlog/client/main";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "@tanstack/react-router";
import { ScrollArea } from "@lootlog/ui/components/scroll-area";
import { Button } from "@lootlog/ui/components/button";
import { StatsTile } from "@lootlog/ui/components/stats-tile";
import { StatsTileGrid } from "@lootlog/ui/components/stats-tile-grid";
import { BandSection } from "@lootlog/ui/components/band-section";
import { ChevronLink } from "@lootlog/ui/components/chevron-link";
import { Clock, Users, Swords, Package } from "lucide-react";
import { QueryErrorNotice } from "@/components/common/query-error-notice";
import { formatDuration } from "@/utils/date/format-duration";
import { EventStatisticsSkeleton } from "./event-statistics-skeleton";
import { useEventEditRoute } from "./hooks/queries/use-event-edit-route";
import { EventPageTabs } from "./components/header/event-page-tabs";
import { EventHistoryViews } from "./components/header/event-history-views";
import { EventHeader } from "./components/header/event-header";
import { EventAudit } from "./components/stats/event-audit";
import { PeriodActivity } from "./components/stats/period-activity";

import { buildAnalyticsQualityModel } from "./utils/event-statistics";
import { formatPoints } from "./utils/format-points";
import { downloadEventCsv } from "./utils/event-csv";
import { EMPTY_VALUE } from "@/constants/empty-value";

export function EventStatisticsPage() {
  const { t } = useTranslation();
  const { event, routeParams } = useEventEditRoute();
  const [heroId, setHeroId] = useState<string>();
  const report = useShowEventAnalytics(routeParams);
  const { data: policy } = useGuildPermissions();
  const canReadLoot = policy?.allows(Capability.LOOTLOG_LOOTS_READ);

  if (report.isLoading) return <EventStatisticsSkeleton />;

  if (!report.data || report.error)
    return (
      <ScrollArea data-under-top-bar className="h-full">
        <EventPageTabs {...routeParams} activeId="kills" />
        <EventHistoryViews {...routeParams} value="statistics" />
        <QueryErrorNotice
          isRetrying={report.isFetching}
          message={t("events.summaryDialog.errorTitle")}
          onRetry={() => void report.refetch()}
        />
      </ScrollArea>
    );
  const { overview, heroes, coverage, loot } = report.data;
  const quality = buildAnalyticsQualityModel(report.data);

  const selected = heroes.filter(
    (hero) => !heroId || hero.heroNpcId === heroId,
  );

  const exportReport = () =>
    downloadEventCsv("statistics", [
      [
        t("events.kills.monster"),
        t("events.kills.kpiKills"),
        t("events.kills.kpiPoints"),
        t("events.statistics.ratio"),
        t("events.statistics.maps"),
        t("events.statistics.sourceTime"),
        t("events.statistics.unique"),
        t("events.statistics.heroic"),
        t("events.statistics.legendary"),
      ],
      ...selected.map((hero) => [
        hero.npcName,
        quality.killSourceConsistent ? hero.totalKills : null,
        hero.totalPoints,
        quality.coverageValid && hero.mapCount ? hero.coveragePercentage : null,
        hero.mapCount,
        report.data.generatedAt,
        canReadLoot ? hero.rarityTotals.unique : null,
        canReadLoot ? hero.rarityTotals.heroic : null,
        canReadLoot ? hero.rarityTotals.legendary : null,
      ]),
    ]);

  const facts = [
    [
      t("events.statistics.unassigned"),
      quality.coverageValid
        ? formatDuration(coverage.totalUnassignedSeconds, "human")
        : EMPTY_VALUE,
    ],
    [
      t("events.statistics.uncovered"),
      quality.coverageValid
        ? formatDuration(coverage.totalUncoveredSeconds, "human")
        : EMPTY_VALUE,
    ],
    [
      t("events.statistics.afk"),
      formatDuration(overview.totalAfkSeconds, "human"),
    ],
    [
      t("events.statistics.busiest"),
      quality.killSourceConsistent &&
      overview.busiestHour !== null &&
      overview.busiestHourKills > 0
        ? t("events.statistics.hour", {
            hour: overview.busiestHour,
            count: overview.busiestHourKills,
          })
        : EMPTY_VALUE,
    ],
    [
      t("events.statistics.unique"),
      canReadLoot ? loot.rarityTotals.unique : EMPTY_VALUE,
    ],
    [
      t("events.statistics.heroic"),
      canReadLoot ? loot.rarityTotals.heroic : EMPTY_VALUE,
    ],
    [
      t("events.statistics.legendary"),
      canReadLoot ? loot.rarityTotals.legendary : EMPTY_VALUE,
    ],
  ];

  return (
    <ScrollArea data-under-top-bar className="h-full">
      <EventHeader tab="kills" />
      <EventHistoryViews {...routeParams} value="statistics" />
      {event && (
        <PeriodActivity
          event={event}
          routeParams={routeParams}
          heroId={heroId}
          setHeroId={setHeroId}
        />
      )}
      <BandSection
        id="statistics-whole"
        tiled
        title={t("events.statistics.whole")}
        description={[
          t("events.statistics.legacy"),
          (!quality.killSourceConsistent || !quality.coverageValid) &&
            t("events.statistics.unavailable"),
        ]
          .filter(Boolean)
          .join(" ")}
      >
        <StatsTileGrid className="sm:grid-cols-2 xl:grid-cols-4">
          <StatsTile
            icon={Users}
            label={t("events.participants.title")}
            value={overview.participantCount}
            detail={t("events.statistics.points", {
              points: formatPoints(overview.totalPoints),
            })}
          />
          <StatsTile
            icon={Swords}
            label={t("events.kills.kpiKills")}
            value={
              quality.killSourceConsistent ? overview.totalKills : EMPTY_VALUE
            }
            detail={quality.dominantHero?.npcName}
          />
          <StatsTile
            icon={Clock}
            label={t("events.statistics.coverage")}
            value={
              quality.coverageValid
                ? Math.round(coverage.coveragePercentage) + "%"
                : EMPTY_VALUE
            }
            detail={t("events.statistics.windows", {
              count: coverage.totalWindowCount,
            })}
          />
          <StatsTile
            icon={Package}
            label={t("events.loots.title")}
            value={canReadLoot ? loot.totalLoots : EMPTY_VALUE}
            detail={
              formatDuration(overview.totalTrackedSeconds, "human") +
              " · " +
              t("events.kills.kpiTotalTime")
            }
          />
        </StatsTileGrid>
      </BandSection>
      <BandSection
        id="statistics-activity"
        title={t("events.statistics.activity")}
      >
        <dl className="grid gap-x-8 gap-y-2 sm:grid-cols-2 xl:grid-cols-3 text-sm">
          {facts.map(([label, value]) => (
            <div
              key={label}
              className="flex items-center justify-between gap-2"
            >
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="font-medium tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        {Object.entries(quality.leaders).map(
          ([field, leader]) =>
            leader && (
              <div
                className="mt-2 flex items-center justify-between gap-3 text-sm"
                key={field}
              >
                <span>{t("events.statistics." + field)}</span>
                <ChevronLink
                  className="min-w-0 shrink"
                  render=<Link
                    to="/$guildId/events/$eventId/members/$memberId"
                    params={{
                      ...routeParams,
                      memberId: String(leader.leader.member.id),
                    }}
                  />
                >
                  <span className="truncate">{leader.leader.member.name}</span>{" "}
                  ·{" "}
                  {field === "longestDuty"
                    ? formatDuration(leader.leader.primaryValue, "human")
                    : formatPoints(leader.leader.primaryValue)}
                </ChevronLink>
              </div>
            ),
        )}
      </BandSection>
      <BandSection
        id="statistics-targets"
        title={t("events.statistics.target")}
        tiled
        trailing={
          <Button
            variant="chip"
            size="sm"
            disabled={!selected.length}
            onClick={exportReport}
          >
            {t("events.statistics.csv")}
          </Button>
        }
      >
        {selected.map((hero) => (
          <div
            key={hero.heroNpcId}
            className="grid items-center gap-2 border-b p-3 text-sm tabular-nums sm:grid-cols-2 sm:px-4 xl:grid-cols-4"
          >
            <ChevronLink
              className="min-w-0 shrink"
              render=<Link
                to="/$guildId/events/$eventId/heroes/$heroId/kills"
                params={{ ...routeParams, heroId: hero.heroNpcId }}
              />
            >
              <span className="truncate">{hero.npcName}</span>
            </ChevronLink>
            <span>
              {t("events.kills.kpiKills")}{" "}
              {quality.killSourceConsistent ? hero.totalKills : EMPTY_VALUE} ·{" "}
              {t("events.statistics.points", {
                points: formatPoints(hero.totalPoints),
              })}
            </span>
            <span>
              {t("events.statistics.coverage")}{" "}
              {quality.coverageValid && hero.mapCount
                ? Math.round(hero.coveragePercentage) + "%"
                : EMPTY_VALUE}
            </span>
            <span>
              {canReadLoot
                ? t("events.statistics.items", { ...hero.rarityTotals })
                : EMPTY_VALUE}
            </span>
          </div>
        ))}
      </BandSection>
      <EventAudit params={routeParams} />
    </ScrollArea>
  );
}
