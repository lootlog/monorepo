import { aggregateCoverage } from "./event-analytics.aggregates.js";
import { expect, it } from "bun:test";
import { hourlyActivity, hourlyCoverage } from "./event-hourly-activity.js";

it("includes both autumn clock hours and excludes windows where only a daily total survived", () => {
  const from = new Date("2026-10-25T00:30:00Z");
  const until = new Date("2026-10-25T02:05:00Z");

  const covered = hourlyActivity(from, until, [
    {
      start: Date.parse("2026-10-25T00:45:00Z"),
      end: Date.parse("2026-10-25T01:15:00Z"),
    },
  ]);

  const totals = hourlyCoverage();
  totals.add(from, until, [
    { activeMsByHour: covered },
    { activeMsByHour: [0, 0, 0] },
  ]);
  totals.add(from, until, [{}]);
  expect(totals.rows()).toEqual([
    { weekday: 6, hour: 2, activeSeconds: 1800, availableSeconds: 10800 },
    { weekday: 6, hour: 3, activeSeconds: 0, availableSeconds: 600 },
  ]);
});

it("limits each hourly capacity to the time a map was included", () => {
  const totals = hourlyCoverage();
  totals.add(
    new Date("2026-03-16T00:00:00Z"),
    new Date("2026-03-16T02:00:00Z"),
    [{ activeMsByHour: [60000, 120000], activeRangeMs: [3540000, 3720000] }],
  );
  expect(totals.rows()).toEqual([
    { weekday: 0, hour: 1, availableSeconds: 60, activeSeconds: 60 },
    { weekday: 0, hour: 2, availableSeconds: 120, activeSeconds: 120 },
  ]);
});

it("aggregates fractional map availability without counting historical rows with no map evidence", () => {
  const base = {
    windowOpenedAt: new Date(0),
    windowClosedAt: new Date(60000),
    heroNpcId: "a",
    totalWindowSeconds: 60,
    totalUnassignedSeconds: 0,
    totalUncoveredSeconds: 0,
  };

  const coverage = aggregateCoverage(
    [
      {
        ...base,
        totalCoverageSeconds: 1,
        mapStats: [{ activeRangeMs: [0, 800], activeMsByHour: [600] }],
      },
      { ...base, totalCoverageSeconds: 8, mapStats: null },
    ],
    [{ id: "a", npcName: "Hero", npcIcon: null, maps: [] }],
  );

  expect(coverage.coveragePercentage).toBe(75);
  expect(coverage.heroCoverageById.get("a")?.coveragePercentage).toBe(75);
});
