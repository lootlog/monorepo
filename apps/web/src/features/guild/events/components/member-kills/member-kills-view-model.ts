export type MemberStatsSummary = {
  totalKills: number;
  totalPoints: number;
  totalTimeSeconds: number;
  avgAfkPercentage: number;
  avgPointsPerKill: number;
  avgTimePerKillSeconds: number;
};

export type MemberIdentity = {
  avatar?: string | null;
  name: string;
  userId: string;
};

export const formatPercentage = (value: number) => `${formatPoints(value)}%`;

export const getTrackingLabels = ({
  trackingDurationPercentage,
  trackingDurationSeconds,
}: Pick<
  KillHistoryMemberEntry["memberPoint"],
  "trackingDurationPercentage" | "trackingDurationSeconds"
>) => ({
  trackingPercentage:
    trackingDurationPercentage !== null
      ? `${Math.round(trackingDurationPercentage)}%`
      : EMPTY_VALUE,
  trackingTime:
    trackingDurationSeconds !== null
      ? formatDuration(trackingDurationSeconds, "human")
      : EMPTY_VALUE,
});

export const getMemberKillScoringViewModel = (
  kill: KillHistoryMemberEntry,
  t: TFunction,
) => {
  const point = kill.memberPoint;

  const scoring = getScoringBreakdown(point);

  return {
    point,
    hasManualPointsAdjustment: scoring.manualAdjustmentPoints !== 0,
    ...getTrackingLabels(point),
    scoringItems: getScoringItems({ ...scoring, t }),
  };
};

import type { TFunction } from "i18next";
import type { KillHistoryMemberEntry } from "@lootlog/client/main";
import { formatPoints } from "../../utils/format-points";
import {
  getScoringBreakdown,
  getScoringItems,
} from "../../utils/scoring-presentation";
import { EMPTY_VALUE } from "@/constants/empty-value";
import { formatDuration } from "@/utils/date/format-duration";
