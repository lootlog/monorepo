import { describe, expect, test } from "vitest";
import {
  addDays,
  differenceInCalendarDays,
  isSameWeek,
  startOfWeek,
} from "./calendar-days";

describe("calendar days", () => {
  test("a week starts on Monday, also when the day is a Sunday", () => {
    expect(startOfWeek(new Date(2026, 11, 20, 18, 30))).toEqual(
      new Date(2026, 11, 14),
    );
    expect(startOfWeek(new Date(2026, 11, 14, 0, 0))).toEqual(
      new Date(2026, 11, 14),
    );
    expect(isSameWeek(new Date(2026, 11, 20), new Date(2026, 11, 21))).toBe(
      false,
    );
  });

  test("calendar day differences ignore the time of day and month ends", () => {
    expect(
      differenceInCalendarDays(
        new Date(2027, 0, 1, 0, 5),
        new Date(2026, 11, 31, 23, 55),
      ),
    ).toBe(1);
    expect(
      differenceInCalendarDays(
        addDays(new Date(2026, 2, 23), 7),
        new Date(2026, 2, 23),
      ),
    ).toBe(7);
  });
});
