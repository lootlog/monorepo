import { scheduleRange } from "./schedule-time";
import { DAYS } from "./constants";
import type { NormalizedReservation } from "./normalize-reservation";
import type { ReservationSegment } from "./types";

const endHour = (segment: ReservationSegment) =>
  segment.startHour + segment.durationHours;

const assignOverlapLanes = (
  daySegments: ReservationSegment[],
): ReservationSegment[] => {
  const sorted = daySegments.sort(
    (left, right) =>
      left.startHour - right.startHour ||
      left.durationHours - right.durationHours,
  );

  const result: ReservationSegment[] = [];
  let groupStart = 0;

  while (groupStart < sorted.length) {
    let groupEnd = groupStart + 1;
    const first = sorted[groupStart];

    if (!first) break;
    let latestEnd = endHour(first);

    while (groupEnd < sorted.length) {
      const next = sorted[groupEnd];

      if (!next || next.startHour >= latestEnd) break;
      latestEnd = Math.max(latestEnd, endHour(next));
      groupEnd += 1;
    }

    const group = sorted.slice(groupStart, groupEnd);
    const laneEnds: number[] = [];

    const withLanes = group.map((segment) => {
      let lane = laneEnds.findIndex((end) => end <= segment.startHour);

      if (lane === -1) lane = laneEnds.length;
      laneEnds[lane] = endHour(segment);

      return { ...segment, lane };
    });

    const laneCount = Math.max(1, laneEnds.length);
    result.push(...withLanes.map((segment) => ({ ...segment, laneCount })));
    groupStart = groupEnd;
  }

  return result;
};

export function getReservationSegments(
  reservations: NormalizedReservation[],
  weekStart: Date,
  overscanDays = 0,
) {
  const visibleStart = new Date(weekStart);
  visibleStart.setDate(visibleStart.getDate() - overscanDays);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + DAYS.length + overscanDays);

  const segments: ReservationSegment[] = [];

  for (const reservation of reservations) {
    if (reservation.endsAt <= reservation.startsAt) continue;

    if (reservation.endsAt <= visibleStart || reservation.startsAt >= weekEnd) {
      continue;
    }

    for (
      let dayIdx = 0 - overscanDays;
      dayIdx < DAYS.length + overscanDays;
      dayIdx += 1
    ) {
      const dayStart = new Date(weekStart);
      dayStart.setDate(dayStart.getDate() + dayIdx);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(dayStart);
      dayEnd.setDate(dayEnd.getDate() + 1);

      if (reservation.endsAt <= dayStart || reservation.startsAt >= dayEnd) {
        continue;
      }

      const segmentStart =
        reservation.startsAt > dayStart
          ? new Date(reservation.startsAt)
          : dayStart;

      const segmentEnd =
        reservation.endsAt < dayEnd ? new Date(reservation.endsAt) : dayEnd;

      segments.push({
        reservation,
        id: `${reservation.id}:${dayIdx}`,
        dayIdx,
        ...scheduleRange(segmentStart, segmentEnd),
        segmentStart,
        segmentEnd,
        isReservationStart:
          segmentStart.getTime() === reservation.startsAt.getTime(),
        lane: 0,
        laneCount: 1,
      });
    }
  }

  return Array.from(
    { length: DAYS.length + overscanDays * 2 },
    (_, index) => index - overscanDays,
  ).flatMap((dayIdx) =>
    assignOverlapLanes(segments.filter((segment) => segment.dayIdx === dayIdx)),
  );
}
