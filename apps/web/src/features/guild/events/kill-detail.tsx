import { AttendanceCorrection } from "./components/kills/attendance-correction";
import { Button } from "@lootlog/ui/components/button";
import { downloadEventCsv } from "./utils/event-csv";
import { EVENT_SCORING_EVIDENCE_FACTORS } from "@lootlog/domain/scoring";
import { canAdjustPoints, canReadMemberActivity } from "./utils/event-access";
import { useParams } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { ScrollArea } from "@lootlog/ui/components/scroll-area";
import { useGuildPermissions } from "@/hooks/api/use-guild-permissions";
import { useIsViewer } from "@/hooks/auth/use-is-viewer";
import { EventParticipationConfirmationDialog } from "./components/dialogs/event-participation-confirmation-dialog";
import { KillDetailSummary } from "./components/kills/kill-detail-summary";
import { KillMapsTimelineSection } from "./components/kills/kill-maps-timeline-section";
import { KillParticipantsCard } from "./components/kills/kill-participants-card";
import { EventHeroLoots } from "./components/stats/event-hero-loots";
import { MultipliersCard } from "./components/stats/multipliers-card";
import { useKillDetail } from "./hooks/queries/use-kill-detail";
import { useEventHeroProfession } from "./hooks/queries/use-event-hero-profession";
import { normalizeBonusBreakdown } from "./utils/normalize-bonus-breakdown";
import { LIST_TILE_RULE_CLASS } from "@lootlog/ui/lib/list-tile";
import { KillDetailColumns } from "./components/kills/kill-detail-columns";
import { QueryErrorNotice } from "@/components/common/query-error-notice";
import { EventLoadError } from "./components/event-load-error";
import { EventKillDetailSkeleton } from "./event-kill-detail-skeleton";
import { getKillDetailErrorKind } from "./utils/kill-detail-error";
import {
  getKillParticipantScoring,
  settlementWindow,
} from "./utils/scoring-applied-rules";

export const KillDetail = () => {
  const { t } = useTranslation();
  const { guildId, eventId, heroId, killId } = useParams({ strict: false });
  const isViewer = useIsViewer();
  const { data: accessPolicy } = useGuildPermissions();

  const canEditPoints = canAdjustPoints(accessPolicy);

  const queryGuildId = guildId ?? "";
  const queryEventId = eventId ?? "";
  const queryHeroId = heroId ?? "";
  const queryKillId = killId ?? "";

  const { data, isLoading, error, isFetching, refetch } = useKillDetail({
    guildId: queryGuildId,
    eventId: queryEventId,
    heroId: queryHeroId,
    killId: queryKillId,
  });

  const heroProf = useEventHeroProfession({
    guildId: queryGuildId,
    eventId: queryEventId,
    heroId: queryHeroId,
  });

  if (isLoading) {
    return <EventKillDetailSkeleton />;
  }

  const isUnavailable = getKillDetailErrorKind(error) !== "failure";

  if (!data || isUnavailable) {
    return (
      <EventLoadError
        backTo="hero"
        guildId={queryGuildId}
        eventId={queryEventId}
        heroId={queryHeroId}
        error={error}
        titles={{
          403: t("events.killDetail.accessDenied"),
          404: t("events.killDetail.notFound"),
          500: t("events.killDetail.error"),
        }}
        onRetry={() => refetch()}
      />
    );
  }

  const { kill, eventConfig } = data;
  const participants = kill.points ?? [];
  const window = settlementWindow(kill);

  const scoring = Number.isFinite(eventConfig.firstSpawnPoints)
    ? null
    : getKillParticipantScoring(kill, eventConfig.scoringRules);

  const getHighlightedRuleIds = () => {
    return Array.from(
      new Set(
        participants.flatMap((participant) => {
          if (!isViewer(participant.member.userId)) return [];

          const evaluatedRuleIds =
            scoring
              ?.explain(participant)
              .result.appliedRules.map((rule) => rule.ruleId) ?? [];

          const bonusBreakdownRuleIds = normalizeBonusBreakdown(
            participant.bonusBreakdown,
          )
            .map((bonus) => bonus.ruleId)
            .filter((ruleId): ruleId is string => ruleId.trim().length > 0);

          return [...evaluatedRuleIds, ...bonusBreakdownRuleIds];
        }),
      ),
    );
  };

  const highlightedRuleIds = getHighlightedRuleIds();

  return (
    <div className="flex h-full min-h-0 flex-col">
      <EventParticipationConfirmationDialog
        guildId={guildId}
        eventId={eventId}
      />

      <ScrollArea
        data-under-top-bar
        className="min-h-0 min-w-0 max-w-full flex-1"
      >
        {error && (
          <QueryErrorNotice
            message={t("events.killDetail.error")}
            onRetry={() => void refetch()}
            isRetrying={isFetching}
            className={LIST_TILE_RULE_CLASS}
          />
        )}
        {canEditPoints && (
          <AttendanceCorrection
            key={kill.id}
            guildId={queryGuildId}
            eventId={queryEventId}
            kill={kill}
          />
        )}
        <KillDetailSummary kill={kill} heroProf={heroProf} />
        <div className="flex justify-end p-2">
          <Button
            variant="chip"
            disabled={!participants.length || Boolean(error)}
            onClick={() =>
              downloadEventCsv("settlement", [
                [
                  t("events.kills.monster"),
                  t("events.kills.date"),
                  t("events.statistics.outcome"),
                  t("events.ranking.player"),
                  t("events.kills.kpiPoints"),
                  t("events.period.totalTimeSeconds"),
                  t("events.kills.pointsTooltip.basePoints"),
                  t("events.kills.pointsTooltip.manualAdjustment"),
                  ...EVENT_SCORING_EVIDENCE_FACTORS.map((factor) =>
                    t("events.scoring.factor." + factor),
                  ),
                ],
                ...participants.map((row) => {
                  const personal = canReadMemberActivity(
                    accessPolicy,
                    isViewer(row.member.userId),
                  );

                  return [
                    kill.heroNpc.npcName,
                    kill.killedAt,
                    kill.outcome
                      ? t("events.statistics." + kill.outcome)
                      : null,
                    row.member.name,
                    row.points,
                    row.trackingDurationSeconds,
                    personal ? row.basePoints : null,
                    personal ? row.manualAdjustmentPoints : null,
                    ...EVENT_SCORING_EVIDENCE_FACTORS.map((factor) => {
                      const value = row.evidence?.[factor];

                      return personal && value !== null && value !== undefined
                        ? t("events.scoring.booleanValue." + String(value))
                        : null;
                    }),
                  ];
                }),
              ])
            }
          >
            {t("events.statistics.csv")}
          </Button>
        </div>

        <KillDetailColumns
          participants={
            <KillParticipantsCard
              participants={participants}
              scoring={scoring}
              guildId={guildId}
              eventId={eventId}
              killId={killId}
              canEdit={canEditPoints}
            />
          }
          maps={
            <KillMapsTimelineSection
              eventId={queryEventId}
              heroId={queryHeroId}
              killId={queryKillId}
              minSpawnTimeAtKill={kill.minSpawnTimeAtKill}
              endTime={window.end}
              t={t}
            />
          }
          rules={
            <MultipliersCard
              eventConfig={eventConfig}
              hasAnalysis={scoring !== null}
              highlightedRuleIds={highlightedRuleIds}
              t={t}
            />
          }
          loots={
            kill.outcome !== "EFFORT" && (
              <EventHeroLoots
                guildId={queryGuildId}
                eventId={queryEventId}
                heroId={queryHeroId}
                killId={queryKillId}
              />
            )
          }
        />
      </ScrollArea>
    </div>
  );
};
