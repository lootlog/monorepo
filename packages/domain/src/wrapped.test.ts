import { describe, expect, it } from "bun:test";
import {
  pickWrappedArchetype,
  pickWrappedDayPart,
  type WrappedArchetypeStats,
} from "./wrapped.js";

const hours = (minutes: Record<number, number>) =>
  Array.from({ length: 24 }, (_, hour) => minutes[hour] ?? 0);

const quietYear: WrappedArchetypeStats = {
  loots: { total: 40, legends: 0 },
  kills: { total: 300, unluckiestNpc: { kills: 30 } },
  people: { distinct: 12 },
  pvp: null,
  online: null,
};

const everythingAtOnce: WrappedArchetypeStats = {
  loots: { total: 900, legends: 14 },
  kills: { total: 9000, unluckiestNpc: { kills: 400 } },
  people: { distinct: 150 },
  pvp: { battles: 300, wins: 240, losses: 60 },
  online: { minutes: 30_000, minutesByHour: hours({ 23: 20_000, 14: 10_000 }) },
};

describe("pickWrappedArchetype", () => {
  it("falls back to the wanderer when no threshold is reached", () => {
    expect(pickWrappedArchetype(quietYear)).toBe("wanderer");
  });

  it("puts legends before every other title a player also earned", () => {
    expect(pickWrappedArchetype(everythingAtOnce)).toBe("legendMagnet");
  });

  it("walks the remaining titles in a fixed order as earlier ones stop applying", () => {
    const withoutLegends = {
      ...everythingAtOnce,
      loots: { total: 900, legends: 2 },
    };

    const withoutBadLuck = {
      ...withoutLegends,
      kills: { total: 9000, unluckiestNpc: null },
    };

    const withoutPvp = { ...withoutBadLuck, pvp: null };
    const withoutNights = { ...withoutPvp, online: null };
    const withoutPeople = { ...withoutNights, people: { distinct: 20 } };

    const withoutKills = {
      ...withoutPeople,
      kills: { total: 800, unluckiestNpc: null },
    };

    expect(
      [
        withoutLegends,
        withoutBadLuck,
        withoutPvp,
        withoutNights,
        withoutPeople,
        withoutKills,
      ].map(pickWrappedArchetype),
    ).toEqual([
      "unlucky",
      "pvpTerror",
      "nightHunter",
      "partySoul",
      "workhorse",
      "collector",
    ]);
  });

  it("does not call a losing fighter a PvP terror", () => {
    expect(
      pickWrappedArchetype({
        ...quietYear,
        pvp: { battles: 400, wins: 150, losses: 250 },
      }),
    ).toBe("wanderer");
  });

  it("needs most of the time at night for the night hunter, not just long hours", () => {
    expect(
      pickWrappedArchetype({
        ...quietYear,
        online: {
          minutes: 30_000,
          minutesByHour: hours({ 13: 25_000, 23: 5000 }),
        },
      }),
    ).toBe("wanderer");
  });
});

describe("pickWrappedDayPart", () => {
  it("counts the hours around midnight as one night", () => {
    expect(pickWrappedDayPart(hours({ 22: 50, 23: 50, 2: 50, 12: 120 }))).toBe(
      "night",
    );
  });

  it("has no answer without any recorded time", () => {
    expect(pickWrappedDayPart(hours({}))).toBeNull();
  });
});
