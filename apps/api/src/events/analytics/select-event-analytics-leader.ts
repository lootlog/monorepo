import { roundEventDisplayValue } from "#src/events/round-event-display-value";
import type {
  EventAnalyticsLeaderDto,
  EventAnalyticsLeaderResultDto,
} from "#src/events/analytics/event-analytics.model";
import type { MemberSummary } from "#src/contracts/shared";

type EventAnalyticsLeaderCandidate = { member: MemberSummary };

const toLeader = (
  { member: { id, name, avatar, userId } }: EventAnalyticsLeaderCandidate,
  primaryValue: number,
  secondaryValue: number | null,
): EventAnalyticsLeaderDto => ({
  member: { id, name, avatar, userId },
  primaryValue: roundEventDisplayValue(primaryValue),
  secondaryValue:
    secondaryValue === null ? null : roundEventDisplayValue(secondaryValue),
});

export const selectEventAnalyticsLeader = <
  T extends EventAnalyticsLeaderCandidate,
>(
  entries: T[],
  getPrimaryValue: (entry: T) => number,
  getSecondaryValue?: (entry: T) => number,
): EventAnalyticsLeaderResultDto => {
  const candidates = entries.flatMap((entry) => {
    const primaryValue = getPrimaryValue(entry);

    if (!Number.isFinite(primaryValue)) {
      return [];
    }

    const rawSecondaryValue = getSecondaryValue?.(entry);

    const secondaryValue =
      rawSecondaryValue === undefined || !Number.isFinite(rawSecondaryValue)
        ? null
        : rawSecondaryValue;

    return [{ entry, primaryValue, secondaryValue }];
  });

  if (candidates.length === 0) {
    return {
      winner: null,
      candidateCount: 0,
      tiedWinnerCount: 0,
    };
  }

  const maximumValue = Math.max(
    ...candidates.map((candidate) => candidate.primaryValue),
  );

  const tiedWinners = candidates.filter(
    (candidate) => candidate.primaryValue === maximumValue,
  );

  const [winner] = tiedWinners;

  if (maximumValue <= 0 || !winner || tiedWinners.length !== 1) {
    return {
      winner: null,
      candidateCount: candidates.length,
      tiedWinnerCount: tiedWinners.length,
    };
  }

  return {
    winner: toLeader(winner.entry, winner.primaryValue, winner.secondaryValue),
    candidateCount: candidates.length,
    tiedWinnerCount: 1,
  };
};
