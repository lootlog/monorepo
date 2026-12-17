import { describe, expect, it } from "bun:test";
import { Schema } from "effect";
import {
  CreateReservationRequest,
  ReservationResponse,
  UpdateReservationRequest,
} from "./schemas.js";

const reservation = {
  id: 1,
  spotId: "spot",
  spotName: "Spot",
  startsAt: "2026-09-04T12:00:00Z",
  endsAt: "2026-09-04T13:00:00Z",
  comment: null,
  createdAt: "2026-09-04T11:00:00Z",
  author: { userId: "user-1", displayName: "Player", avatarUrl: null },
  sourceOrganization: {
    name: "Organization",
    iconUrl: null,
    isCurrent: true,
    calendarPath: "/calendar",
  },
  isMine: true,
  canEdit: true,
  canCancel: true,
  reminderMinutesBefore: null,
  editingConstraints: {
    reservationMaxDurationMinutes: 180,
    reservationMinDurationMinutes: 30,
    reservationTimeGranularityMinutes: 15,
    reservationMaxAdvanceDays: 7,
  },
};

describe("reservation contracts", () => {
  it("rejects editing limits outside the allowed range", () => {
    expect(() =>
      Schema.decodeSync(ReservationResponse)({
        ...reservation,
        editingConstraints: {
          ...reservation.editingConstraints,
          reservationMaxAdvanceDays: 0,
        },
      }),
    ).toThrow();
  });

  it("accepts timezone offsets and requires a meaningful partial reservation update", () => {
    const dates = {
      startsAt: "2026-09-04T12:00:00+02:00",
      endsAt: "2026-09-04T13:00:00+02:00",
    };

    expect(
      Schema.decodeSync(CreateReservationRequest)({
        ...dates,
        reminderMinutesBefore: 15,
      }),
    ).toEqual({ ...dates, reminderMinutesBefore: 15 });
    expect(() =>
      Schema.decodeUnknownSync(CreateReservationRequest)({
        ...dates,
        reminderMinutesBefore: 10,
      }),
    ).toThrow();
    expect(() => Schema.decodeSync(UpdateReservationRequest)({})).toThrow();
    expect(() =>
      Schema.decodeUnknownSync(UpdateReservationRequest)({ unsupported: true }),
    ).toThrow();
    expect(
      Schema.decodeSync(UpdateReservationRequest)({ comment: "" }),
    ).toEqual({ comment: "" });
  });
});
