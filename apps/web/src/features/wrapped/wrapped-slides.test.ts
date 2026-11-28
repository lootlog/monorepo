import { beforeAll, describe, expect, it } from "vitest";
import i18n, { loadWrappedTranslations } from "@/i18n/config";
import { partialYearStartMonth } from "./wrapped-format";
import { buildWrappedSlides } from "./wrapped-slides";
import type { WrappedStats } from "./wrapped-title";

const emptyYear: WrappedStats = {
  year: 2026,
  title: "wanderer",
  character: null,
  loots: {
    total: 0,
    unique: 0,
    heroic: 0,
    legends: 0,
    bestDay: null,
    bestMonth: null,
    luckyWeekday: null,
    luckyHour: null,
    firstLegend: null,
    lastLegend: null,
    doubleHit: null,
    longestDrought: null,
    luckyNpc: null,
    luckyMap: null,
    legendsCaught: 0,
    legendsToOthers: 0,
    topTaker: null,
  },
  kills: {
    trackedSince: null,
    total: 0,
    byType: [],
    distinctNpcs: 0,
    months: [],
    recordDay: null,
    recordHour: null,
    longestMarathonHours: 0,
    longestDayStreak: 0,
    unluckiestNpc: null,
    characters: [],
  },
  people: { distinct: 0, crew: [], bestDuo: null },
  pvp: null,
  online: null,
};

const owner = { isOwner: true, fallbackName: "Wilczur" };

const slideIds = (stats: WrappedStats) =>
  buildWrappedSlides(stats, i18n.t, owner).map((slide) => slide.id);

beforeAll(loadWrappedTranslations);

describe("buildWrappedSlides", () => {
  it("tells no story about a year without any recorded activity", () => {
    expect(slideIds(emptyYear)).toEqual([]);
  });

  it("frames the chapters that have data with the intro and the finale", () => {
    expect(
      slideIds({
        ...emptyYear,
        loots: { ...emptyYear.loots, total: 12, unique: 12 },
        people: { ...emptyYear.people, distinct: 3 },
      }),
    ).toEqual(["intro", "loots", "people", "finale"]);
  });

  it("leaves out chapters whose numbers would all be zero", () => {
    expect(
      slideIds({
        ...emptyYear,
        loots: {
          ...emptyYear.loots,
          total: 5,
          bestDay: { date: "2026-03-14", legends: 0, heroic: 0 },
        },
        kills: {
          ...emptyYear.kills,
          total: 40,
          unluckiestNpc: { name: "Renegat", icon: null, world: "x", kills: 0 },
        },
        pvp: {
          battles: 0,
          wins: 0,
          losses: 0,
          longestWinStreak: 0,
          damageDealt: 0,
          criticalHits: 0,
          evasions: 0,
          blocks: 0,
          nemesis: null,
          favouriteVictim: null,
          giantSlain: null,
          legendaryBonuses: [],
        },
        online: {
          trackedSince: null,
          minutes: 20,
          activeDays: 1,
          longestDayStreak: 1,
          longestSessionMinutes: 20,
          latestLogout: null,
          minutesByHour: [],
          minutesByWeekday: [],
          worlds: [],
        },
      }),
    ).toEqual(["intro", "loots", "kills", "finale"]);
  });

  it("keeps bars and rows within what one slide can show", () => {
    const [, , kills] = buildWrappedSlides(
      {
        ...emptyYear,
        loots: { ...emptyYear.loots, total: 1 },
        kills: {
          ...emptyYear.kills,
          total: 900,
          distinctNpcs: 30,
          longestMarathonHours: 4,
          longestDayStreak: 9,
          recordDay: { date: "2026-08-02", kills: 120 },
          recordHour: { start: "2026-08-02T18:00:00Z", kills: 40 },
          byType: [
            { type: "ELITE2", kills: 500 },
            { type: "ELITE3", kills: 0 },
            { type: "HERO", kills: 200 },
            { type: "EVENT_HERO", kills: 90 },
            { type: "COLOSSUS", kills: 60 },
            { type: "TITAN", kills: 30 },
            { type: "ELITE", kills: 20 },
          ],
        },
      },
      i18n.t,
      owner,
    );

    expect(kills?.bars.map((bar) => bar.value)).toEqual([500, 200, 90, 60, 30]);
    expect(kills?.rows).toHaveLength(4);
  });
});

describe("a shared Wrapped without other players' names", () => {
  const sharedSponsor: WrappedStats = {
    ...emptyYear,
    title: "privateSponsor",
    loots: {
      ...emptyYear.loots,
      total: 40,
      legends: 9,
      legendsToOthers: 7,
      topTaker: { legends: 7 },
    },
    kills: {
      ...emptyYear.kills,
      total: 300,
      unluckiestNpc: {
        name: "Renegat Baulus",
        icon: null,
        world: "luvia",
        kills: 300,
      },
    },
  };

  const slides = () =>
    buildWrappedSlides(sharedSponsor, i18n.t, {
      isOwner: false,
      fallbackName: null,
    });

  it("leaves out the row that would name the player who took the legends", () => {
    const unlucky = slides().find((slide) => slide.id === "unlucky");

    expect(unlucky?.rows.map((row) => row.label)).not.toContain(
      i18n.t("wrapped.slides.unlucky.topTaker"),
    );
  });

  it("speaks of the missing player as someone in the title line", () => {
    expect(slides().find((slide) => slide.id === "finale")?.unit).toBe(
      "Ktoś dziękuje za legendy (7) i prosi o więcej",
    );
  });
});

describe("partialYearStartMonth", () => {
  it("treats tracking that began at Warsaw midnight on 1 January as the whole year", () => {
    expect(partialYearStartMonth("2025-12-31T23:00:00Z", 2026)).toBeNull();
    expect(partialYearStartMonth("2024-05-01T10:00:00Z", 2026)).toBeNull();
    expect(partialYearStartMonth(null, 2026)).toBeNull();
  });

  it("names the Warsaw month in which tracking began during the year", () => {
    expect(partialYearStartMonth("2026-05-31T22:30:00Z", 2026)).toBe(6);
    expect(partialYearStartMonth("2026-01-02T08:00:00Z", 2026)).toBe(1);
  });
});
