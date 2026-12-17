import { describe, expect, it } from "vitest";
import { DEFAULT_RESERVATION_SETTINGS as settings } from "@lootlog/domain/reservations";
import {
  findFreeReservationRanges,
  getReservationDurationOptions,
} from "./find-nearest-free-reservation-range";

const at = (day: number, hour: number, minute = 0) =>
  new Date(2026, 0, day, hour, minute);

const search = {
  settings,
  now: at(1, 12, 7),
  durationMinutes: 120,
  period: "any",
  weekdays: [],
} as const;

describe("findFreeReservationRanges", () => {
  it("skips short gaps, merges overlaps and offers one full session per day", () => {
    expect(
      findFreeReservationRanges({
        ...search,
        intervals: [
          { startsAt: at(1, 14), endsAt: at(1, 15, 7) },
          { startsAt: at(1, 12, 45), endsAt: at(1, 14, 30) },
          { startsAt: at(1, 17, 15), endsAt: at(2, 7) },
        ],
      }),
    ).toEqual([
      { startsAt: at(1, 15, 15), endsAt: at(1, 17, 15) },
      { startsAt: at(2, 7), endsAt: at(2, 9) },
      { startsAt: at(3, 0), endsAt: at(3, 2) },
    ]);
  });

  it("allows an evening start to finish after midnight without overlapping a night booking", () => {
    expect(
      findFreeReservationRanges({
        ...search,
        period: "evening",
        intervals: [
          { startsAt: at(1, 18), endsAt: at(1, 23) },
          { startsAt: at(2, 0, 30), endsAt: at(2, 1) },
          { startsAt: at(2, 17), endsAt: at(2, 23) },
        ],
      })[0],
    ).toEqual({ startsAt: at(2, 23), endsAt: at(3, 1) });
  });

  it("filters by start day across weeks even when a session ends on Monday", () => {
    expect(
      findFreeReservationRanges({
        ...search,
        period: "evening",
        weekdays: [7],
        settings: { ...settings, reservationMaxAdvanceDays: 17 },
        intervals: [{ startsAt: at(4, 17), endsAt: at(4, 23) }],
      }),
    ).toEqual([
      { startsAt: at(4, 23), endsAt: at(5, 1) },
      { startsAt: at(11, 18), endsAt: at(11, 20) },
    ]);
  });

  it("never shifts a morning session to noon or past the last permitted start", () => {
    expect(
      findFreeReservationRanges({
        ...search,
        period: "morning",
        settings: { ...settings, reservationMaxAdvanceDays: 1 },
        intervals: [{ startsAt: at(2, 6), endsAt: at(2, 11, 55) }],
      }),
    ).toEqual([]);
  });

  it("includes the last allowed start but checks conflicts beyond it", () => {
    const intervals = [{ startsAt: at(1, 12), endsAt: at(8, 12) }];
    expect(findFreeReservationRanges({ ...search, intervals })).toEqual([
      { startsAt: at(8, 12), endsAt: at(8, 14) },
    ]);
    expect(
      findFreeReservationRanges({
        ...search,
        intervals: [...intervals, { startsAt: at(8, 13), endsAt: at(8, 15) }],
      }),
    ).toEqual([]);
  });

  it("offers only durations that can be saved on the organization's grid", () => {
    expect(
      getReservationDurationOptions({
        ...settings,
        reservationMinDurationMinutes: 45,
        reservationMaxDurationMinutes: 250,
        reservationTimeGranularityMinutes: 60,
      }),
    ).toEqual([60, 120, 180, 240]);
  });
});
