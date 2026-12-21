import { PeriodFilter } from "./components/shared/period-filter";
import { useRankingScope } from "./hooks/use-ranking-scope";
import { Button } from "@lootlog/ui/components/button";
import { EventSelect } from "./components/shared/event-select";
import { downloadEventCsv } from "./utils/event-csv";
import { canAdjustPoints } from "./utils/event-access";
import { getRankingSelection } from "./components/ranking/event-ranking-selection";
import { EventLoadError } from "./components/event-load-error";
import { EventRankingSkeleton } from "./event-ranking-skeleton";
import { LIST_TILE_RULE_CLASS } from "@lootlog/ui/lib/list-tile";
import { QueryErrorNotice } from "@/components/common/query-error-notice";
import { useTranslation } from "react-i18next";
import { useParams } from "@tanstack/react-router";
import { ScrollArea } from "@lootlog/ui/components/scroll-area";
import { EventRankingTable } from "./components/ranking/event-ranking-table";
import { HeroTabs } from "./components/shared/hero-tabs";
import { EventHeader } from "./components/header/event-header";
import { useState } from "react";
import { EventParticipationConfirmationDialog } from "./components/dialogs/event-participation-confirmation-dialog";
import { useGuildPermissions } from "@/hooks/api/use-guild-permissions";
import { useCurrentMember } from "./hooks/queries/use-current-member";
import { useListEventRanking, useShowEvent } from "@lootlog/client/main";

const metrics = ["totalPoints", "totalKills", "totalTimeSeconds"] as const;

export const EventRankingPage = () => {
  const { t } = useTranslation();
  const { guildId, eventId } = useParams({ strict: false });
  const [selectedHeroName, setSelectedHeroName] = useState<string | null>(null);
  const hasEventRouteParams = Boolean(guildId && eventId);
  const queryGuildId = guildId ?? "";
  const queryEventId = eventId ?? "";

  const { data: accessPolicy } = useGuildPermissions();

  const { data: currentMember } = useCurrentMember(guildId);

  const canEditPoints = canAdjustPoints(accessPolicy);

  const {
    data: event,
    isLoading: isEventLoading,
    error: eventError,
    refetch: refetchEvent,
  } = useShowEvent(
    {
      guildId: queryGuildId,
      eventId: queryEventId,
    },
    {
      query: {
        enabled: hasEventRouteParams,
      },
    },
  );

  const scope = useRankingScope(event);
  const { bounds } = scope;
  const [metric, setMetric] = useState<(typeof metrics)[number]>("totalPoints");

  const {
    data: rankings = [],
    isLoading: isRankingLoading,
    error: rankingError,
    refetch: refetchRanking,
    isFetching: isRankingFetching,
  } = useListEventRanking(
    {
      guildId: queryGuildId,
      eventId: queryEventId,
    },
    bounds,
    {
      query: {
        enabled: hasEventRouteParams && Boolean(event),
      },
    },
  );

  if (isEventLoading || isRankingLoading) {
    return <EventRankingSkeleton />;
  }

  if (eventError || !event) {
    return (
      <EventLoadError
        backTo="event"
        guildId={queryGuildId}
        eventId={queryEventId}
        error={eventError}
        onRetry={() => refetchEvent()}
      />
    );
  }

  const heroes = event.heroNpcs ?? [];

  const { effectiveSelectedHeroName, filteredRankings } = getRankingSelection(
    heroes,
    rankings,
    selectedHeroName,
  );

  const rows = [...filteredRankings].sort(
    (a, b) => b[metric] - a[metric] || b.totalPoints - a.totalPoints,
  );

  const exportRows = () =>
    downloadEventCsv("ranking", [
      [
        t("events.ranking.player"),
        t("events.kills.monster"),
        ...metrics.map((key) => t(`events.period.${key}`)),
        t("events.period.label"),
        t("events.statistics.rangeFrom"),
        t("events.statistics.rangeTo"),
      ],
      ...rows.map((row) => [
        row.member.name,
        row.heroNpcName,
        row.totalPoints,
        row.totalKills,
        row.totalTimeSeconds,
        t("events.period." + scope.period),
        bounds?.from,
        bounds?.to,
      ]),
    ]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <EventParticipationConfirmationDialog
        guildId={guildId}
        eventId={eventId}
      />
      <ScrollArea data-under-top-bar className="min-h-0 flex-1">
        <EventHeader tab="ranking" />
        <div className="flex flex-wrap items-end gap-3 p-3">
          <PeriodFilter event={event} scope={scope} />
          <EventSelect
            label={t("events.period.metric")}
            value={metric}
            values={metrics}
            describe={(value) => t(`events.period.${value}`)}
            onChange={setMetric}
          />
          <Button
            variant="chip"
            disabled={!rows.length || Boolean(rankingError)}
            onClick={exportRows}
          >
            {t("events.statistics.csv")}
          </Button>
        </div>
        <HeroTabs
          placement="page"
          heroes={heroes}
          valueKey="npcName"
          value={effectiveSelectedHeroName ?? undefined}
          onValueChange={(heroName) => setSelectedHeroName(heroName ?? null)}
        />
        {rankingError && (
          <QueryErrorNotice
            message={t("events.ranking.error")}
            onRetry={() => void refetchRanking()}
            isRetrying={isRankingFetching}
            className={LIST_TILE_RULE_CLASS}
          />
        )}

        {(!rankingError || rankings.length > 0) && (
          <EventRankingTable
            rankings={filteredRankings}
            metric={metric}
            guildId={queryGuildId}
            eventId={queryEventId}
            canEdit={canEditPoints && !bounds}
            currentMemberId={currentMember?.id}
          />
        )}
      </ScrollArea>
    </div>
  );
};
