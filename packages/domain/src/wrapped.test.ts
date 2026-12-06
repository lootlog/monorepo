import { describe, expect, it } from "bun:test";
import {
  pickWrappedDayPart,
  pickWrappedTitle,
  type WrappedTitleStats,
} from "./wrapped.js";

const hours = (minutes: Record<number, number>) =>
  Array.from({ length: 24 }, (_, hour) => minutes[hour] ?? 0);

const months = (kills: Record<number, number>) =>
  Array.from({ length: 12 }, (_, index) => ({
    month: index + 1,
    kills: kills[index + 1] ?? 0,
  }));

const steadyYear: WrappedTitleStats = {
  loots: {
    total: 400,
    heroic: 200,
    legends: 12,
    legendsCaught: 3,
    legendsToOthers: 6,
    bestDay: { legends: 2 },
    luckyWeekday: { legends: 3 },
    luckyHour: { hour: 20, legends: 2 },
    longestDrought: { days: 20 },
    luckyNpc: { legends: 3 },
    topTaker: { legends: 2 },
  },
  kills: {
    total: 600,
    distinctNpcs: 30,
    longestMarathonHours: 5,
    longestDayStreak: 8,
    byType: [{ type: "ELITE2", kills: 600 }],
    months: months({ 6: 100, 7: 100, 8: 100, 9: 100, 10: 100, 11: 100 }),
    recordHour: { kills: 20 },
    unluckiestNpc: { kills: 80 },
    characters: [{ world: "gordion", kills: 600 }],
  },
  people: { distinct: 120, crew: [{ loots: 90 }] },
  pvp: null,
  online: null,
};

const fighter = (
  pvp: Partial<NonNullable<WrappedTitleStats["pvp"]>>,
): WrappedTitleStats => ({
  ...steadyYear,
  pvp: {
    battles: 400,
    wins: 200,
    losses: 180,
    longestWinStreak: 6,
    damageDealt: 1_000_000,
    evasions: 100,
    blocks: 100,
    nemesis: null,
    favouriteVictim: null,
    giantSlain: null,
    legendaryBonuses: [],
    ...pvp,
  },
});

const online = (
  minutesByHour: readonly number[],
): NonNullable<WrappedTitleStats["online"]> => ({
  minutes: minutesByHour.reduce((total, minutes) => total + minutes, 0),
  activeDays: 60,
  longestDayStreak: 10,
  longestSessionMinutes: 240,
  minutesByHour,
  minutesByWeekday: [100, 100, 100, 100, 100, 100, 100],
});

describe("pickWrappedTitle", () => {
  it("leaves an unremarkable year with the free-spirit title", () => {
    expect(pickWrappedTitle(steadyYear)).toBe("wanderer");
  });

  it("prefers the rarest title among those a player earned", () => {
    const everyLegendToOthers = {
      ...steadyYear,
      loots: {
        ...steadyYear.loots,
        total: 2000,
        legends: 36,
        legendsCaught: 4,
        legendsToOthers: 26,
      },
      kills: { ...steadyYear.kills, total: 6000 },
    };

    expect(pickWrappedTitle(everyLegendToOthers)).toBe("sponsor");
  });

  it("gives a huge haul its own title instead of a broad grind title", () => {
    expect(
      pickWrappedTitle({
        ...steadyYear,
        loots: { ...steadyYear.loots, total: 12_000 },
        kills: { ...steadyYear.kills, total: 6000 },
      }),
    ).toBe("collector");
  });

  it("tells a dominant fighter from one who mostly loses", () => {
    expect(pickWrappedTitle(fighter({ wins: 320, losses: 70 }))).toBe(
      "pvpTerror",
    );

    expect(pickWrappedTitle(fighter({ wins: 120, losses: 270 }))).toBe(
      "punchingBag",
    );
  });

  it("calls a single burst of activity a straw fire only once the player went quiet", () => {
    const burstIn = (month: number) => ({
      ...steadyYear,
      kills: { ...steadyYear.kills, months: months({ [month]: 550, 6: 50 }) },
    });

    expect(pickWrappedTitle(burstIn(8))).toBe("strawFire");
    expect(pickWrappedTitle(burstIn(12))).toBe("wanderer");
  });

  it("reads kills without any recorded loot as missing loot, not as a year without a legend", () => {
    const legendless: WrappedTitleStats = {
      ...steadyYear,
      loots: { ...steadyYear.loots, total: 60, heroic: 10, legends: 0 },
    };

    expect(pickWrappedTitle(legendless)).toBe("volunteer");
    expect(
      pickWrappedTitle({
        ...legendless,
        loots: { ...legendless.loots, total: 0, heroic: 0 },
        people: { distinct: 0, crew: [] },
      }),
    ).toBe("noWitnesses");
  });

  it("needs most of the time at night for the night shift, not just long hours", () => {
    expect(
      pickWrappedTitle({
        ...steadyYear,
        online: online(hours({ 23: 3000, 1: 2000, 14: 3000 })),
      }),
    ).toBe("nightShift");

    expect(
      pickWrappedTitle({
        ...steadyYear,
        online: online(hours({ 13: 7000, 23: 1000 })),
      }),
    ).toBe("wanderer");
  });

  it("keeps the resident and second-job titles for ten and six hours a day", () => {
    const daily = (hoursPerDay: number) =>
      pickWrappedTitle({
        ...steadyYear,
        online: online(
          Array.from({ length: 24 }, () => (hoursPerDay * 60 * 60) / 24),
        ),
      });

    expect(daily(10)).toBe("resident");
    expect(daily(9)).toBe("secondJob");
    expect(daily(6)).toBe("secondJob");
    expect(daily(5)).toBe("wanderer");
  });

  it("does not judge the rhythm of a player with only a few recorded hours", () => {
    expect(
      pickWrappedTitle({ ...steadyYear, online: online(hours({ 23: 600 })) }),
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
