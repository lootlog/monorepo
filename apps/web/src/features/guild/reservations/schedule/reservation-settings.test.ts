import { describe, expect, it } from "vitest";
import {
  clampReservationEndDate,
  isReservationStartSelectable,
  validateReservationDateRange,
} from "./reservation-settings";

describe("reservation settings helpers", () => {
  const settings = {
    reservationMaxDurationMinutes: 180,
    reservationMinDurationMinutes: 30,
    reservationTimeGranularityMinutes: 15,
    reservationMaxAdvanceDays: 7,
    reservationActiveLimitPerSpot: 3,
  };

  const now = new Date(2026, 0, 1, 12, 0, 0, 0);

  it("accepts a valid reservation date range", () => {
    expect(
      validateReservationDateRange({
        fromDate: new Date(2026, 0, 1, 12, 30),
        toDate: new Date(2026, 0, 1, 14, 0),
        settings,
        now,
      }),
    ).toBeNull();
  });

  it("rejects a reservation shorter than the configured minimum", () => {
    expect(
      validateReservationDateRange({
        fromDate: new Date(2026, 0, 1, 12, 30),
        toDate: new Date(2026, 0, 1, 12, 45),
        settings,
        now,
      }),
    ).toBe("minimumDuration");
  });

  it("rejects a reservation longer than the configured maximum", () => {
    expect(
      validateReservationDateRange({
        fromDate: new Date(2026, 0, 1, 12, 30),
        toDate: new Date(2026, 0, 1, 16, 0),
        settings,
        now,
      }),
    ).toBe("maximumDuration");
  });

  it("rejects a reservation starting too far in the future", () => {
    expect(
      validateReservationDateRange({
        fromDate: new Date(2026, 0, 9, 12, 15),
        toDate: new Date(2026, 0, 9, 13, 0),
        settings,
        now,
      }),
    ).toBe("maxAdvance");
  });

  it("rejects dates outside the configured grid step", () => {
    expect(
      validateReservationDateRange({
        fromDate: new Date(2026, 0, 1, 12, 33),
        toDate: new Date(2026, 0, 1, 13, 33),
        settings,
        now,
      }),
    ).toBe("invalidTimeGrid");
  });

  it("rejects a reservation starting before the past tolerance", () => {
    expect(
      validateReservationDateRange({
        fromDate: new Date(2026, 0, 1, 10, 45),
        toDate: new Date(2026, 0, 1, 11, 30),
        settings,
        now,
      }),
    ).toBe("startTooOld");
  });

  it.each([
    { secondsLate: 60, expected: null },
    { secondsLate: 61, expected: "startTooOld" },
  ])(
    "judges a start $secondsLate seconds ago as $expected",
    ({ secondsLate, expected }) => {
      const fromDate = new Date(2026, 0, 1, 12, 0);

      expect(
        validateReservationDateRange({
          fromDate,
          toDate: new Date(2026, 0, 1, 13, 0),
          settings,
          now: new Date(fromDate.getTime() + secondsLate * 1000),
        }),
      ).toBe(expected);
    },
  );

  it("allows an unchanged past start while editing an active reservation", () => {
    expect(
      validateReservationDateRange({
        fromDate: new Date(2026, 0, 1, 10, 45),
        toDate: new Date(2026, 0, 1, 13, 0),
        settings,
        now,
        allowPastStart: true,
      }),
    ).toBeNull();
  });

  it("does not allow opening the form for a grid selection in the past", () => {
    expect(
      isReservationStartSelectable(new Date(2026, 0, 1, 11, 59), now),
    ).toBe(false);
    expect(isReservationStartSelectable(now, now)).toBe(true);
  });

  it("clamps dragged range to the configured maximum duration", () => {
    expect(
      clampReservationEndDate({
        anchorDate: new Date(2026, 0, 1, 12, 0),
        targetDate: new Date(2026, 0, 1, 18, 0),
        settings,
        now,
      }),
    ).toEqual(new Date(2026, 0, 1, 14, 45));
  });

  it("clamps dragged range to the configured maximum advance window", () => {
    expect(
      clampReservationEndDate({
        anchorDate: new Date(2026, 0, 8, 10, 0),
        targetDate: new Date(2026, 0, 8, 13, 0),
        settings: {
          ...settings,
          reservationMaxAdvanceDays: 7,
          reservationMaxDurationMinutes: 720,
        },
        now,
      }),
    ).toEqual(new Date(2026, 0, 8, 12, 0));
  });
});
