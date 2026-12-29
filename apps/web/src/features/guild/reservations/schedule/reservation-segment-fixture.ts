import type { ReservationSegment } from "./types";

export const createReservationSegment = (dayIdx = 3): ReservationSegment => {
  const startsAt = new Date(2026, 0, 8, 10, 0);
  const endsAt = new Date(2026, 0, 8, 11, 0);

  return {
    id: `reservation-${dayIdx}`,
    dayIdx,
    startHour: 10,
    durationHours: 1,
    segmentStart: startsAt,
    segmentEnd: endsAt,
    isReservationStart: true,
    lane: 0,
    laneCount: 1,
    reservation: {
      id: 1,
      spotId: "driady",
      spotName: "Driady",
      startsAt,
      endsAt,
      createdAt: startsAt,
      comment: null,
      author: { userId: null, displayName: "Alderaan", avatarUrl: null },
      sourceOrganization: {
        name: "Zgarbieni",
        iconUrl: null,
        isCurrent: true,
        calendarPath: "/zgarbieni/reservations/driady",
      },
      isMine: true,
      canEdit: true,
      canCancel: true,
      editingConstraints: {
        reservationMaxDurationMinutes: 180,
        reservationMinDurationMinutes: 30,
        reservationTimeGranularityMinutes: 15,
        reservationMaxAdvanceDays: 7,
      },
      reminderMinutesBefore: null,
    },
  };
};
