import { createTimerFixture } from "@/test/timer-fixtures";
import type { Timer } from "@/api/timers.api";
import { describe, expect, it } from "vitest";
import { getTimerTimeLeft, isManualTimer } from "./timers-utils";

const createTimer = (overrides: Partial<Timer> = {}) =>
  createTimerFixture({
    minSpawnTime: "2026-04-22T10:01:00.000Z",
    maxSpawnTime: "2026-04-22T10:02:30.000Z",
    ...overrides,
  });

describe("timers-utils", () => {
  it("calculates Timer time from an explicit epoch", () => {
    const epoch = new Date("2026-04-22T10:00:00.000Z").getTime();

    expect(getTimerTimeLeft(createTimer(), epoch)).toEqual({
      maxTimeLeft: 150_000,
      minTimeLeft: 60_000,
    });
  });

  it("calculates deleted Timer time from deletedAt", () => {
    const epoch = new Date("2026-04-22T10:00:00.000Z").getTime();

    expect(
      getTimerTimeLeft(
        createTimer({ deletedAt: "2026-04-22T09:59:30.000Z" }),
        epoch,
      ),
    ).toEqual({
      maxTimeLeft: -30_000,
      minTimeLeft: -30_000,
    });
  });

  it("recognizes manual Timers", () => {
    expect(
      isManualTimer(
        createTimer({ npc: { ...createTimer().npc, margonemType: 999 } }),
      ),
    ).toBe(true);
  });
});
