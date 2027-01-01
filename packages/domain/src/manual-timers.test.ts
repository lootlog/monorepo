import { describe, expect, it } from "bun:test";
import {
  buildManualTimerRequest,
  formatTimerDuration,
  MANUAL_TIMER_MAX_DURATION_SECONDS,
  manualTimerDurationsFromRespawn,
  parseTimerDuration,
  validateManualTimerForm,
} from "./manual-timers.js";

describe("parseTimerDuration", () => {
  it("parses hours, minutes, and seconds in mixed formats", () => {
    expect(parseTimerDuration("1h 2m 3s")).toBe(3723);
    expect(parseTimerDuration("1h2m3s")).toBe(3723);
    expect(parseTimerDuration("15m")).toBe(900);
    expect(parseTimerDuration("2H 5S")).toBe(7205);
  });

  it("returns zero for empty or malformed values", () => {
    expect(parseTimerDuration("   ")).toBe(0);
    expect(parseTimerDuration("1h garbage")).toBe(0);
    expect(parseTimerDuration("garbage 5m")).toBe(0);
  });

  it("caps the duration at the maximum", () => {
    expect(parseTimerDuration("9999h")).toBe(MANUAL_TIMER_MAX_DURATION_SECONDS);
  });

  it("reads back what formatTimerDuration writes", () => {
    expect(parseTimerDuration(formatTimerDuration(3723))).toBe(3723);
  });
});

describe("manualTimerDurationsFromRespawn", () => {
  it("prefills the window around the respawn base", () => {
    expect(
      manualTimerDurationsFromRespawn({
        latestRespBaseSeconds: 3600,
        latestRespawnRandomness: 10,
      }),
    ).toEqual({ minDuration: "0h 54m 0s", maxDuration: "1h 6m 0s" });
  });
});

describe("validateManualTimerForm", () => {
  it("asks for a respawn time or dates", () => {
    expect(validateManualTimerForm({ name: "Boss" })).toEqual([
      { field: "minDuration", code: "provideRespawnOrDates" },
    ]);
  });

  it("asks for the fields of the chosen mode", () => {
    expect(
      validateManualTimerForm({ name: "Boss", useDates: true }).map(
        ({ field }) => field,
      ),
    ).toEqual(["startDate", "endDate"]);
    expect(
      validateManualTimerForm({ name: "Boss", useDates: false }).map(
        ({ field }) => field,
      ),
    ).toEqual(["minDuration", "maxDuration"]);
  });

  it("rejects a maximum shorter than the minimum", () => {
    expect(
      validateManualTimerForm({
        name: "Boss",
        minDuration: "2h",
        maxDuration: "1h",
      }),
    ).toEqual([{ field: "maxDuration", code: "maxDurationMin" }]);
  });

  it("rejects an end date that is not after the start", () => {
    expect(
      validateManualTimerForm({
        name: "Boss",
        startDate: "2026-04-22T10:00",
        endDate: "2026-04-22T10:00",
      }),
    ).toEqual([{ field: "endDate", code: "endDateAfterStart" }]);
  });

  it("rejects a name and level outside the limits", () => {
    expect(
      validateManualTimerForm({
        name: "Boss",
        lvl: "500",
        minDuration: "1h",
        maxDuration: "28h",
      }),
    ).toEqual([]);
    expect(
      validateManualTimerForm({
        name: "",
        lvl: "501",
        minDuration: "1h",
        maxDuration: "2h",
      }).map(({ code }) => code),
    ).toEqual(["nameRequired", "lvlRange"]);
  });
});

describe("buildManualTimerRequest", () => {
  it("counts both bounds from the estimated kill, even across midnight", () => {
    const values = {
      name: "Renegat Baulus",
      killedAt: "2026-04-22T23:55:00Z",
      minDuration: "54m",
      maxDuration: "1h 6m",
    };

    expect(validateManualTimerForm(values)).toEqual([]);
    expect(buildManualTimerRequest(values, { useDates: false })).toEqual({
      name: values.name,
      customMinSpawnTime: "2026-04-23T00:49:00.000Z",
      customMaxSpawnTime: "2026-04-23T01:01:00.000Z",
    });
  });

  it("fills a missing custom end only from a known NPC maximum", () => {
    const values = {
      name: "Renegat Baulus",
      startDate: "2026-04-22T10:00:00Z",
      endDate: "",
      useDates: true,
    };

    const npc = { latestRespBaseSeconds: 3600, latestRespawnRandomness: 10 };
    expect(validateManualTimerForm(values, npc)).toEqual([]);
    expect(buildManualTimerRequest(values, { useDates: true, npc })).toEqual({
      name: values.name,
      customMinSpawnTime: "2026-04-22T10:00:00.000Z",
      customMaxSpawnTime: "2026-04-22T11:06:00.000Z",
    });
    expect(
      validateManualTimerForm(values, { latestRespBaseSeconds: 0 }),
    ).toEqual([{ field: "endDate", code: "endDateRequired" }]);
  });

  it("sends durations unless custom dates are chosen", () => {
    expect(
      buildManualTimerRequest(
        {
          name: "Boss",
          lvl: "80",
          type: "HERO",
          minDuration: "1h",
          maxDuration: "28h 30m",
        },
        { useDates: false, prof: "w" },
      ),
    ).toEqual({
      name: "Boss",
      lvl: 80,
      prof: "w",
      type: "HERO",
      minSeconds: 3600,
      maxSeconds: 102_600,
    });
  });

  it("sends the custom spawn window as ISO timestamps", () => {
    const request = buildManualTimerRequest(
      {
        name: "Boss",
        startDate: "2026-04-22T10:00",
        endDate: "2026-04-22T11:00",
      },
      { useDates: true },
    );

    expect(request).toEqual({
      name: "Boss",
      customMinSpawnTime: new Date("2026-04-22T10:00").toISOString(),
      customMaxSpawnTime: new Date("2026-04-22T11:00").toISOString(),
    });
  });
});
