import type { TFunction } from "i18next";
import { ArrowDownUp } from "lucide-react";
import { EventRankingRowsSkeleton } from "./components/ranking/event-ranking-rows-skeleton";
import { EventResultsSurface } from "./components/shared/event-results-surface";
import { PeriodFilter } from "./components/shared/period-filter";
import { useRankingScope } from "./hooks/use-ranking-scope";
import { EventSelect } from "./components/shared/event-select";
import {
  getEventOperationPolicy,
  canAdjustPoints,
  canReadPointHistory,
} from "./utils/event-access";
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

  if (isEventLoading) {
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

  const canEditPoints = canAdjustPoints(
    getEventOperationPolicy(accessPolicy, event.status),
  );

  const heroes = event.heroNpcs;

  const { effectiveSelectedHeroName, filteredRankings } = getRankingSelection(
    heroes,
    rankings,
    selectedHeroName,
  );

  const resetPeriod = () => {
    scope.setPeriod(scope.defaultPeriod);
    scope.setOffset(0);
  };

  const controls = (
    <>
      <PeriodFilter event={event} scope={scope} />
      <EventSelect
        icon={ArrowDownUp}
        label={t("events.period.metric")}
        value={metric}
        defaultValue="totalPoints"
        values={metrics}
        describe={(value) => t(`events.period.${value}`)}
        onChange={setMetric}
      />
    </>
  );

  return (
    <div className="flex h-full min-h-0 flex-col">
      <EventParticipationConfirmationDialog
        guildId={guildId}
        eventId={eventId}
      />
      <ScrollArea data-under-top-bar className="min-h-0 flex-1">
        <EventHeader tab="ranking" />
        <EventResultsSurface
          search={
            heroes.length > 1 && (
              <HeroTabs
                placement="page"
                heroes={heroes}
                valueKey="npcName"
                value={effectiveSelectedHeroName}
                onValueChange={(heroName) =>
                  setSelectedHeroName(heroName ?? null)
                }
              />
            )
          }
          filters={controls}
          filtersLabel={t("common.filters.title")}
          chips={getRankingChips(
            scope,
            metric,
            resetPeriod,
            () => setMetric("totalPoints"),
            t,
          )}
          onClearFilters={() => {
            resetPeriod();
            setMetric("totalPoints");
          }}
          scrollResetKey={JSON.stringify([
            effectiveSelectedHeroName,
            scope.period,
            scope.offset,
            metric,
          ])}
        >
          {isRankingLoading && <EventRankingRowsSkeleton />}
          {rankingError && (
            <QueryErrorNotice
              message={t("events.ranking.error")}
              onRetry={() => void refetchRanking()}
              isRetrying={isRankingFetching}
              className={LIST_TILE_RULE_CLASS}
            />
          )}

          {!isRankingLoading && (!rankingError || rankings.length > 0) && (
            <EventRankingTable
              rankings={filteredRankings}
              onClearFilters={
                bounds || selectedHeroName
                  ? () => {
                      setSelectedHeroName(null);
                      scope.setPeriod("LIFETIME");
                      scope.setOffset(0);
                      setMetric("totalPoints");
                    }
                  : undefined
              }
              metric={metric}
              guildId={queryGuildId}
              eventId={queryEventId}
              canEdit={canEditPoints && !bounds}
              canViewHistory={canReadPointHistory(accessPolicy) && !bounds}
              currentMemberId={currentMember?.id}
            />
          )}
        </EventResultsSurface>
      </ScrollArea>
    </div>
  );
};

function getRankingChips(
  scope: ReturnType<typeof useRankingScope>,
  metric: (typeof metrics)[number],
  resetPeriod: () => void,
  resetMetric: () => void,
  t: TFunction,
) {
  return [
    ...(scope.period === scope.defaultPeriod && scope.offset === 0
      ? []
      : [
          {
            id: "period",
            label: t(`events.period.${scope.period}`),
            onRemove: resetPeriod,
          },
        ]),
    ...(metric === "totalPoints"
      ? []
      : [
          {
            id: "metric",
            label: t(`events.period.${metric}`),
            onRemove: resetMetric,
          },
        ]),
  ];
}
