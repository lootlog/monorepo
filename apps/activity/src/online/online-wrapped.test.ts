import { describe, expect, it } from "bun:test";
import { summarizeWrappedOnline } from "./online-wrapped.js";

describe("wrapped online summary", () => {
  it("ranks a logout before dawn above one late in the evening", () => {
    const summary = summarizeWrappedOnline({
      sessions: [
        { startedAtMs: 0, seconds: 60, logoutLocalTime: "23:40" },
        { startedAtMs: 0, seconds: 60, logoutLocalTime: "04:53" },
        { startedAtMs: 0, seconds: 60, logoutLocalTime: "06:00" },
        { startedAtMs: 0, seconds: 60, logoutLocalTime: null },
      ],
      hours: [],
      worlds: [],
    });

    expect(summary.latestLogout).toBe("04:53");
  });

  it("keeps a session that crosses midnight whole while crediting each day, weekday and hour", () => {
    const summary = summarizeWrappedOnline({
      sessions: [
        {
          startedAtMs: Date.parse("2026-11-01T21:30:00Z"),
          seconds: 7200,
          logoutLocalTime: "00:30",
        },
        {
          startedAtMs: Date.parse("2026-11-04T10:00:00Z"),
          seconds: 1800,
          logoutLocalTime: "11:30",
        },
      ],
      hours: [
        { date: "2026-11-01", hour: 22, seconds: 1800 },
        { date: "2026-11-01", hour: 23, seconds: 3600 },
        { date: "2026-11-02", hour: 0, seconds: 1800 },
        { date: "2026-11-04", hour: 11, seconds: 1800 },
      ],
      worlds: [
        { world: "luvia", seconds: 1800 },
        { world: "classic", seconds: 9000 },
        { world: "outside-range", seconds: 0 },
      ],
    });

    expect(summary).toMatchObject({
      trackedSince: "2026-11-01T21:30:00.000Z",
      minutes: 150,
      activeDays: 3,
      longestDayStreak: 2,
      longestSessionMinutes: 120,
      worlds: [
        { world: "classic", minutes: 150 },
        { world: "luvia", minutes: 30 },
      ],
    });
    expect(summary.minutesByWeekday).toEqual([30, 0, 30, 0, 0, 0, 90]);
    expect(summary.minutesByHour).toEqual([
      30, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 30, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 30,
      60,
    ]);
  });
});
