import {
  getListTileLinkClassName,
  LIST_TILE_ACTIONS_CLASS,
  LIST_TILE_HOVER_CLASS,
  LIST_TILE_RULE_CLASS,
} from "@lootlog/ui/lib/list-tile";
import type { RankingMetric } from "./event-ranking-selection";
import { RankBadge } from "@/components/common/rank-badge";
import { VIEWER_ROW_CLASS } from "@/components/common/viewer-row";
import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { useTranslation } from "react-i18next";
import type { EventRanking } from "@/lib/api/event-types";
import { EventRankingActions } from "./event-ranking-actions";
import { EventRankingPoints } from "./event-ranking-points";
import { getRankingMemberName } from "./get-ranking-member-name";
import { RankingMemberName } from "./ranking-member-name";
import { formatDuration } from "@/utils/date/format-duration";

type EventRankingTilesProps = {
  metric: RankingMetric;
  rankings: { ranking: EventRanking; place: number }[];
  guildId: string;
  eventId: string;
  canEdit: boolean;
  canViewHistory: boolean;
  currentMemberId?: number;
  onEditPoints: (rankingId: string) => void;
  isEditPending: boolean;
};

export const EventRankingTiles = ({
  rankings,
  metric,
  guildId,
  eventId,
  canEdit,
  canViewHistory,
  currentMemberId,
  onEditPoints,
  isEditPending,
}: EventRankingTilesProps) => {
  const { t } = useTranslation();

  return (
    <ul className="@container/ranking">
      {rankings.map(({ ranking, place }) => {
        const isCurrentMember = ranking.memberId === currentMemberId;
        const afkPercentage = Math.round(ranking.avgAfkPercentage);

        return (
          <li
            key={ranking.id}
            id={`event-ranking-row-${ranking.id}`}
            aria-current={isCurrentMember || undefined}
            data-list-tile
            className={cn(
              "flex min-h-16 items-center",
              LIST_TILE_RULE_CLASS,
              LIST_TILE_HOVER_CLASS,
              isCurrentMember && VIEWER_ROW_CLASS,
            )}
          >
            <div className="relative flex min-w-0 flex-1 self-stretch">
              <Link
                to="/$guildId/events/$eventId/members/$memberId"
                params={{
                  guildId,
                  eventId,
                  memberId: String(ranking.memberId),
                }}
                aria-label={t("events.ranking.openMemberStats", {
                  memberName: getRankingMemberName(ranking, t),
                })}
                className="absolute inset-0 focus-ring-inset"
              />
              <div
                className={cn(
                  getListTileLinkClassName(true),
                  "pointer-events-none relative",
                )}
              >
                <RankBadge rank={place} />
                <span className="min-w-0 flex-1">
                  <span className="pointer-events-auto flex w-fit max-w-full min-w-0">
                    <RankingMemberName
                      ranking={ranking}
                      guildId={guildId}
                      eventId={eventId}
                      nameClassName="text-sm font-semibold whitespace-normal wrap-anywhere"
                    />
                  </span>
                  <span className="mt-0.5 flex flex-wrap gap-x-2 text-xs leading-5 @sm/ranking:gap-x-3 text-muted-foreground tabular-nums">
                    <span
                      className={cn(
                        "whitespace-nowrap",
                        metric === "totalKills" && "font-bold text-primary",
                      )}
                    >
                      {t("events.period.totalKills")} {ranking.totalKills}
                    </span>
                    <span
                      className={cn(
                        "whitespace-nowrap",
                        metric === "totalTimeSeconds" &&
                          "font-bold text-primary",
                      )}
                    >
                      <span className="sr-only">
                        {t("events.ranking.time")}{" "}
                      </span>
                      {formatDuration(ranking.totalTimeSeconds, "human")}
                    </span>
                    {afkPercentage > 0 && (
                      <span className="whitespace-nowrap">
                        {t("events.kills.afkTime")} {afkPercentage}%
                      </span>
                    )}
                  </span>
                </span>
              </div>
            </div>
            <div data-ranking-actions className={LIST_TILE_ACTIONS_CLASS}>
              <EventRankingPoints
                ranking={ranking}
                highlighted={metric === "totalPoints"}
                canViewHistory={canViewHistory}
              />
              <EventRankingActions
                canEdit={canEdit}
                onEditPoints={() => onEditPoints(ranking.id)}
                isEditPending={isEditPending}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
};
