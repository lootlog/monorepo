import { EventGapsLink } from "./components/maps/event-gaps-link";
import { MyEventMaps } from "./components/maps/my-event-maps";
import { useMapOccupancy } from "./hooks/queries/use-map-occupancy";
import { getHeroMapCoverage } from "./utils/hero-map-coverage";
import { isSpawnWindowOpen } from "./utils/is-spawn-window-open";
import { EventLoadError } from "./components/event-load-error";
import { ScrollArea } from "@lootlog/ui/components/scroll-area";
import { EventParticipationConfirmationDialog } from "./components/dialogs/event-participation-confirmation-dialog";
import { HeroManageDialog } from "./components/dialogs/hero-manage-dialog";
import { MapManageDialog } from "./components/dialogs/map-manage-dialog";
import { EventHeader } from "./components/header/event-header";
import { EventHeroesTable } from "./components/heroes/event-heroes-table";
import { RecentKillsPreview } from "./components/kills/recent-kills-preview";
import { EventRankingPreview } from "./components/ranking/event-ranking-preview";
import { EventHeroLoots } from "./components/stats/event-hero-loots";
import { EventDetailSkeleton } from "./event-detail-skeleton";
import { getEventStatusAtTimestamp } from "./utils/event-activity";
import { findEventHeroTimer } from "./utils/find-event-hero-timer";

import { useEventDetail } from "./use-event-detail";
import { useCurrentMember } from "./hooks/queries/use-current-member";
import { getMyHeroScores } from "./utils/my-hero-scores";
import { QueryErrorNotice } from "@/components/common/query-error-notice";
import { LIST_TILE_RULE_CLASS } from "@lootlog/ui/lib/list-tile";
import { EventOverviewRail } from "./event-overview-rail";
import { useMediaQuery } from "usehooks-ts";
import { RESULTS_TABLE_MEDIA_QUERY } from "@/components/common/page-sticky-table-header";

export const EventDetail = () => {
  const {
    guildId,
    eventId,
    event,
    heroDialogOpen,
    setHeroDialogOpen,
    queryGuildId,
    queryEventId,
    selectedHero,
    mapDialogOpen,
    setMapDialogOpen,
    t,
    error,
    canManage,
    canScore,
    refetchEvent,
    mapsError,
    rankingError,
    refetchMaps,
    refetchRanking,
    isMapsFetching,
    isRankingFetching,
    heroes,
    heroTimers,
    heroStats,
    setSelectedHeroId,
    handleEditHero,
    handleManageMaps,
    handleDeleteHero,
    isDeleteHeroPending,
    rankings,
    isLoading,
    isMapsLoading,
  } = useEventDetail();

  const currentMember = useCurrentMember(queryGuildId);
  const isRail = useMediaQuery(RESULTS_TABLE_MEDIA_QUERY);

  const { now, occupancyOf } = useMapOccupancy({
    guildId: queryGuildId,
    eventId: queryEventId,
    presenceGuildId: event?.guildId,
    world: event?.world,
  });

  if (isLoading || isMapsLoading) {
    return <EventDetailSkeleton />;
  }

  if (error || !event) {
    return (
      <EventLoadError
        backTo="list"
        guildId={queryGuildId}
        error={error}
        onRetry={() => refetchEvent()}
      />
    );
  }

  const currentMemberId = currentMember.data?.id;

  const scores = currentMember.isSuccess
    ? getMyHeroScores(heroes, rankings, currentMemberId)
    : undefined;

  const rows = heroes.map((hero, index) => {
    const timer = findEventHeroTimer(heroTimers, {
      heroId: hero.id,
      heroNpcId: hero.npcId,
      heroName: hero.npcName,
    });

    return {
      hero,
      score: scores?.[index],
      timer,
      coverage: isSpawnWindowOpen(timer, now)
        ? getHeroMapCoverage(hero, occupancyOf)
        : undefined,
      stats: heroStats?.find((statistic) => statistic.heroId === hero.id),
    };
  });

  const selectedWindowId = () =>
    rows.find((row) => row.hero.id === selectedHero?.id)?.timer?.windowId;

  const heroesTable = (
    <EventHeroesTable
      rows={rows}
      guildId={queryGuildId}
      eventId={queryEventId}
      canManage={canManage}
      eventEnded={getEventStatusAtTimestamp(event) === "ended"}
      onAddHero={() => {
        setSelectedHeroId(null);
        setHeroDialogOpen(true);
      }}
      onEditHero={handleEditHero}
      onManageMaps={handleManageMaps}
      onDeleteHero={handleDeleteHero}
      isDeleteHeroPending={isDeleteHeroPending}
      showStandings={!currentMember.isError}
    />
  );

  const recentKills = (
    <RecentKillsPreview
      guildId={queryGuildId}
      eventId={queryEventId}
      limit={10}
    />
  );

  const recentLoots = (
    <EventHeroLoots guildId={queryGuildId} eventId={queryEventId} limit={8} />
  );

  return (
    <div className="flex h-full min-h-0 flex-col">
      <EventParticipationConfirmationDialog
        guildId={guildId}
        eventId={eventId}
      />
      {heroDialogOpen && (
        <HeroManageDialog
          key={selectedHero?.id ?? "new"}
          open={heroDialogOpen}
          onOpenChange={setHeroDialogOpen}
          guildId={queryGuildId}
          eventId={queryEventId}
          hero={selectedHero}
          windowId={selectedWindowId()}
          canScore={canScore}
        />
      )}
      {mapDialogOpen && selectedHero && (
        <MapManageDialog
          key={selectedHero.id}
          open={mapDialogOpen}
          onOpenChange={setMapDialogOpen}
          guildId={queryGuildId}
          eventId={queryEventId}
          hero={selectedHero}
        />
      )}

      <ScrollArea data-under-top-bar className="min-h-0 flex-1">
        <EventHeader tab="overview" />
        <EventGapsLink
          guildId={queryGuildId}
          eventId={queryEventId}
          rows={rows}
        />
        <MyEventMaps
          guildId={queryGuildId}
          eventId={queryEventId}
          rows={rows}
          memberId={currentMemberId}
        />
        <div className="min-w-0">
          {mapsError && (
            <QueryErrorNotice
              message={t("events.maps.error")}
              onRetry={() => void refetchMaps()}
              isRetrying={isMapsFetching}
              className={LIST_TILE_RULE_CLASS}
            />
          )}
          {currentMember.isError && (
            <QueryErrorNotice
              message={t("events.score.memberError")}
              onRetry={() => void currentMember.refetch()}
              isRetrying={currentMember.isFetching}
              className={LIST_TILE_RULE_CLASS}
            />
          )}
          {rankingError && (
            <QueryErrorNotice
              message={t("events.ranking.error")}
              onRetry={() => void refetchRanking()}
              isRetrying={isRankingFetching}
              className={LIST_TILE_RULE_CLASS}
            />
          )}
          <EventOverviewRail
            heroes={heroesTable}
            activity={
              <>
                {recentKills}
                {recentLoots}
              </>
            }
            ranking={
              heroes.length > 0 && (
                <EventRankingPreview
                  rankings={rankings}
                  heroNpcs={heroes}
                  guildId={queryGuildId}
                  eventId={queryEventId}
                  limit={isRail ? Infinity : 10}
                  currentMemberId={currentMemberId}
                  pinViewer={isRail}
                />
              )
            }
          />
        </div>
      </ScrollArea>
    </div>
  );
};
