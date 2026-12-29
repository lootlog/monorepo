import { describe, expect, it } from "vitest";
import { summarizePlayTime } from "./summarize-play-time";
import { summarizeWeeks } from "./summarize-weeks";

describe("play time", () => {
  it("rates kills only over whole days whose online time is known", () => {
    const summary = summarizePlayTime(
      [
        { date: "2026-09-27", onlineSeconds: 3600 },
        { date: "2026-09-28", onlineSeconds: 3600 },
        { date: "2026-09-29", onlineSeconds: 7200 },
        { date: "2026-09-30", onlineSeconds: 3600 },
        { date: "2026-10-01", onlineSeconds: null },
        { date: "2026-10-02", onlineSeconds: 7200 },
        { date: "2026-10-03", onlineSeconds: 0 },
        { date: "2026-10-04", onlineSeconds: 600, partial: true },
      ],
      [
        { date: "2026-09-27", kills: 0 },
        { date: "2026-09-28", kills: null },
        { date: "2026-09-29", kills: 10, partial: true },
        { date: "2026-10-01", kills: 500 },
        { date: "2026-10-02", kills: 60 },
        { date: "2026-10-03", kills: 0 },
        { date: "2026-10-04", kills: 300 },
      ],
    );

    expect(summary.killsPerHour).toBe(20);
    expect(summary.playedDays).toBe(6);
    expect(summary.totalSeconds).toBe(25800);
  });
});

describe("week comparison", () => {
  it("compares completed weekdays while showing the ongoing day on the chart", () => {
    const daily = [
      "2026-09-28",
      "2026-09-29",
      "2026-09-30",
      "2026-10-01",
      "2026-10-02",
      "2026-10-03",
      "2026-10-04",
      "2026-10-05",
      "2026-10-06",
      "2026-10-07",
    ].map((date, index) => ({
      date,
      kills: index < 7 ? 10 : 5,
      partial: index === 9,
    }));

    const weeks = summarizeWeeks(daily);

    expect(weeks?.currentKills).toBe(10);
    expect(weeks?.previousKills).toBe(20);
    expect(weeks?.days[2]).toEqual({ weekday: 3, current: 5, previous: 10 });
    expect(weeks?.days[3]).toEqual({ weekday: 4, current: null, previous: 10 });
  });

  it("leaves the totals open when a compared day has no history", () => {
    const weeks = summarizeWeeks([
      { date: "2026-09-28", kills: 4 },
      { date: "2026-09-29", kills: null },
      { date: "2026-09-30", kills: 4 },
      { date: "2026-10-01", kills: 4 },
      { date: "2026-10-02", kills: 4 },
      { date: "2026-10-03", kills: 4 },
      { date: "2026-10-04", kills: 4 },
      { date: "2026-10-05", kills: 6 },
      { date: "2026-10-06", kills: 6 },
      { date: "2026-10-07", kills: 2, partial: true },
    ]);

    expect(weeks?.currentKills).toBe(12);
    expect(weeks?.previousKills).toBeNull();
  });
});
