import { EventWorldMap } from "./components/maps/event-world-map";
import { HeroDialogs } from "./hero-dialogs";
import { QueryErrorNotice } from "@/components/common/query-error-notice";
import { LIST_TILE_RULE_CLASS } from "@lootlog/ui/lib/list-tile";
import { OrganizationPresenceStatus } from "@/components/common/organization-presence-status";
import { BandSection } from "@lootlog/ui/components/band-section";
import { Button } from "@lootlog/ui/components/button";
import { ScrollArea } from "@lootlog/ui/components/scroll-area";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@lootlog/ui/components/tooltip";
import { cn } from "cn";
import { ConfirmDialog } from "@lootlog/ui/components/confirm-dialog";
import { Eraser, Settings } from "lucide-react";
import { EventLoadError } from "./components/event-load-error";
import { EventHeroSkeleton } from "./event-hero-skeleton";
import { getCoveredMapsColorClassName } from "./utils/get-map-coverage-color-class-name";
import { ResetWindow } from "./components/dialogs/reset-window";
import { EventParticipationConfirmationDialog } from "./components/dialogs/event-participation-confirmation-dialog";
import { HeroDetailResponsiveLayout } from "./components/heroes/hero-detail-responsive-layout";
import { RecentKillsPreview } from "./components/kills/recent-kills-preview";
import { EventMapGrid } from "./components/maps/event-map-grid";
import { EventRankingPreview } from "./components/ranking/event-ranking-preview";
import { EventParticipantTile } from "./components/shared/event-participant-tile";
import { EventHeroLoots } from "./components/stats/event-hero-loots";
import { HeroDetailHeader } from "./hero-detail-header";

import { useHeroDetail } from "./use-hero-detail";

const getMapCoverageLabel = (
  canShowCoverageCount: boolean,
  coveredMapsCount: number,
  totalMapsCount: number,
) =>
  canShowCoverageCount
    ? `${coveredMapsCount}/${totalMapsCount}`
    : totalMapsCount;

export const HeroDetail = () => {
  const model = useHeroDetail();

  if (model.status === "loading") {
    return <EventHeroSkeleton />;
  }

  if (model.status === "missing") {
    const { t, error, retry, queryGuildId, queryEventId } = model;

    return (
      <EventLoadError
        backTo="event"
        guildId={queryGuildId}
        eventId={queryEventId}
        error={error}
        onRetry={retry}
        status={error ? undefined : 404}
        titles={{ 404: t("events.heroes.notFound") }}
      />
    );
  }

  const {
    mapsError,
    isMapsFetching,
    refetchMaps,
    hero,
    heroProf,
    event,
    heroTimer,
    reviews,
    windowStatus,
    eventEnded,
    t,
    canManage,
    manageAssignments,
    manageWindows,
    settleWindows,
    respawnAction,
    handleRespawnActionClick,
    RespawnActionIcon,
    guildId,
    eventId,
    canShowCoverageCount,
    coveredMapsCount,
    totalMapsCount,
    handleClearAllAssignments,
    isClearingAssignments,
    uniqueMembers,
    pendingAssignmentCount,
    setMapManageOpen,
    handleSelfAssignClick,
    handleSelfUnassignClick,
    handleManageClick,
    currentMember,
    presenceData,
    presenceGuildId,
    assignmentAllowed,
    assignmentEnabledAt,
    assignmentDisabledMessage,
    activeGapsMap,
    queryGuildId,
    queryEventId,
    rankings,
    queryHeroId,
    setSelectedWindow,
  } = model;

  const memberId = currentMember?.id;

  const canClearAssignments =
    manageAssignments &&
    hero.guardMode !== "AUTOMATIC" &&
    uniqueMembers.length > 0;

  return (
    <div className="flex flex-col h-full min-h-0">
      <EventParticipationConfirmationDialog
        guildId={guildId}
        eventId={eventId}
      />

      <ScrollArea data-under-top-bar className="flex-1 min-h-0">
        <HeroDetailHeader
          hero={hero}
          heroProf={heroProf}
          heroTimer={heroTimer}
          manageWindows={manageWindows}
          settleWindows={settleWindows}
          respawnAction={respawnAction}
          handleRespawnActionClick={handleRespawnActionClick}
          RespawnActionIcon={RespawnActionIcon}
        />

        {reviews?.map((review) => (
          <div
            key={review.id}
            className="flex flex-wrap items-center gap-2 border-b p-3 text-sm"
          >
            <span className="tabular-nums">
              {t("events.respawn.review")} ·{" "}
              {new Date(review.minSpawnTime).toLocaleString()} –{" "}
              {new Date(review.maxSpawnTime).toLocaleString()}
            </span>
            {settleWindows && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedWindow(review.id)}
              >
                {t("events.respawn.closeWindow")}
              </Button>
            )}
            {manageWindows && <ResetWindow windowId={review.id} />}
          </div>
        ))}
        {mapsError && (
          <QueryErrorNotice
            message={t("events.maps.error")}
            onRetry={() => void refetchMaps()}
            isRetrying={isMapsFetching}
            className={LIST_TILE_RULE_CLASS}
          />
        )}

        <HeroDetailResponsiveLayout
          maps={
            <div className="@container/maps">
              <BandSection
                id="hero-maps"
                title={t("events.maps.title")}
                count={
                  <span
                    className={cn(
                      "tabular-nums",
                      canShowCoverageCount &&
                        getCoveredMapsColorClassName(
                          coveredMapsCount,
                          totalMapsCount,
                        ),
                    )}
                  >
                    {getMapCoverageLabel(
                      canShowCoverageCount,
                      coveredMapsCount,
                      totalMapsCount,
                    )}
                  </span>
                }
                tiled
                trailing={
                  (canManage || canClearAssignments) && (
                    <div className="ml-auto flex shrink-0 items-center gap-1.5">
                      {canClearAssignments && (
                        <ConfirmDialog
                          trigger={
                            <Button
                              variant="ghost-destructive"
                              size="sm"
                              className="w-8 px-0 @2xl/maps:w-auto @2xl/maps:px-3"
                              icon={<Eraser />}
                              aria-label={t("events.maps.clearAll")}
                            >
                              <span className="hidden @2xl/maps:inline">
                                {t("events.maps.clearAll")}
                              </span>
                            </Button>
                          }
                          triggerTooltip={t("events.maps.clearAll")}
                          title={t("events.maps.clearAll")}
                          description={t("events.maps.clearAllDescription", {
                            name: hero.npcName,
                          })}
                          confirmButtonLabel={t("events.maps.clearAll")}
                          cancelButtonLabel={t("common.cancel")}
                          pending={isClearingAssignments}
                          disabled={
                            pendingAssignmentCount > 0 || isClearingAssignments
                          }
                          onConfirm={handleClearAllAssignments}
                        />
                      )}
                      {canManage && (
                        <Tooltip>
                          <TooltipTrigger
                            render={
                              <Button
                                variant="ghost"
                                size="sm"
                                className="w-8 px-0 @2xl/maps:w-auto @2xl/maps:px-3"
                                onClick={() => setMapManageOpen(true)}
                                aria-label={t("events.maps.manage")}
                              >
                                <Settings />
                                <span className="hidden @2xl/maps:inline">
                                  {t("events.maps.manage")}
                                </span>
                              </Button>
                            }
                          />
                          <TooltipContent>
                            {t("events.maps.manage")}
                          </TooltipContent>
                        </Tooltip>
                      )}
                    </div>
                  )
                }
              >
                <OrganizationPresenceStatus guildId={presenceGuildId} />
                <EventWorldMap
                  operationPolicy={model.operationPolicy}
                  organizationId={event.guildId}
                  eventId={queryEventId}
                  world={event.world}
                  maxSpawnTime={heroTimer?.maxSpawnTime}
                  key={JSON.stringify([
                    event.guildId,
                    event.id,
                    hero.id,
                    memberId,
                  ])}
                  hero={hero}
                  presence={presenceData}
                  memberId={memberId}
                  disabled={!assignmentAllowed || isClearingAssignments}
                  assign={handleSelfAssignClick}
                  unassign={handleSelfUnassignClick}
                />
                <EventMapGrid
                  accessPolicy={model.operationPolicy}
                  policy={hero}
                  locations={hero.locations}
                  maps={hero.maps}
                  actionsDisabled={isClearingAssignments}
                  onSelfAssignClick={handleSelfAssignClick}
                  onSelfUnassignClick={handleSelfUnassignClick}
                  onManageClick={handleManageClick}
                  currentMemberId={memberId}
                  presenceData={presenceData}
                  assignmentDisabled={!assignmentAllowed}
                  assignmentEnabledAt={assignmentEnabledAt}
                  assignmentDisabledMessage={assignmentDisabledMessage}
                  windowStatus={windowStatus}
                  eventEnded={eventEnded}
                  activeGapsMap={activeGapsMap}
                  vertical
                />
              </BandSection>
            </div>
          }
          participants={
            uniqueMembers.length > 0 ? (
              <BandSection
                id="hero-participants"
                title={t("events.participants.title")}
                count={uniqueMembers.length}
                tiled
              >
                <div className="@container/participants overflow-hidden">
                  <div className="-mb-px -mr-px grid grid-cols-1 @sm/participants:grid-cols-2 @lg/participants:grid-cols-3 @2xl/participants:grid-cols-4">
                    {uniqueMembers.map((member) => (
                      <EventParticipantTile
                        key={member.id}
                        member={member}
                        guildId={queryGuildId}
                        eventId={queryEventId}
                      />
                    ))}
                  </div>
                </div>
              </BandSection>
            ) : null
          }
          sidebar={
            <>
              <EventRankingPreview
                rankings={rankings.filter(
                  (r) => r.heroNpcName === hero.npcName,
                )}
                heroNpcs={[hero]}
                guildId={queryGuildId}
                eventId={queryEventId}
                limit={5}
                currentMemberId={memberId}
              />

              <RecentKillsPreview
                guildId={queryGuildId}
                eventId={queryEventId}
                heroId={queryHeroId}
                limit={5}
              />

              <EventHeroLoots
                guildId={queryGuildId}
                eventId={queryEventId}
                heroId={queryHeroId}
                limit={5}
              />
            </>
          }
        />
      </ScrollArea>
      <HeroDialogs model={model} />
    </div>
  );
};
