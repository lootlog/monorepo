import { expect, it } from "vitest";
import { killActivity, observedIntervals } from "./kill-activity";

it("groups only confirmed kills by Polish wall time across the autumn clock change", () => {
  const sample = killActivity(
    [
      { outcome: "KILL", killedAt: "2026-10-25T00:15:00Z" },
      { outcome: "KILL", killedAt: "2026-10-25T01:15:00Z" },
      { outcome: "EFFORT", killedAt: "2026-10-25T01:20:00Z" },
      { killedAt: "2026-10-25T01:30:00Z" },
      { outcome: "KILL", killedAt: "2026-10-25T23:00:00Z" },
    ],
    { from: "2026-10-25T00:00:00Z", to: "2026-10-25T23:00:00Z" },
  );

  expect(sample.cells[6]?.[0]?.items).toHaveLength(2);
  expect(sample.count).toBe(2);
  expect(sample.unknown).toBe(1);
  expect(sample.effort).toBe(1);
  expect(sample.sample).toBe(4);
});

it("does not turn a missed window or a different target into a measured kill interval", () => {
  const intervals = observedIntervals([
    { heroNpcId: "a", killNumber: 4, killedAt: "2026-10-25T02:15:00Z" },
    { heroNpcId: "b", killNumber: 3, killedAt: "2026-10-25T01:45:00Z" },
    { heroNpcId: "a", killNumber: 3, killedAt: "2026-10-25T01:15:00Z" },
    { heroNpcId: "a", killNumber: 1, killedAt: "2026-10-24T20:15:00Z" },
  ]);

  expect(intervals).toEqual({ count: 1, min: 3600, max: 3600, median: 3600 });
});
