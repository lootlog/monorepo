import { beforeAll, describe, expect, it } from "vitest";
import i18n, { loadWrappedTranslations } from "@/i18n/config";
import {
  buildGuildWrappedSlides,
  type GuildWrappedStats,
} from "./guild-wrapped-slides";

const emptyYear: GuildWrappedStats = {
  year: 2026,
  loots: {
    total: 0,
    unique: 0,
    heroic: 0,
    legends: 0,
    bestDay: null,
    bestMonth: null,
    firstLegend: null,
    luckyNpc: null,
    luckyMap: null,
  },
  kills: {
    trackedSince: null,
    total: 0,
    byType: [],
    months: [],
    recordDay: null,
  },
  awards: {
    luckiest: null,
    unluckiest: null,
    hardestWorker: null,
    nightOwl: null,
    socialite: null,
    bestDuo: null,
  },
  standing: null,
};

const slidesOf = (stats: GuildWrappedStats) =>
  buildGuildWrappedSlides(stats, "Zakon Świtu", i18n.t);

const slide = (stats: GuildWrappedStats, id: string) =>
  slidesOf(stats).find((candidate) => candidate.id === id);

beforeAll(loadWrappedTranslations);

describe("buildGuildWrappedSlides", () => {
  it("tells no story about a year without any recorded activity", () => {
    expect(slidesOf(emptyYear)).toEqual([]);
  });

  it("leaves out the chapters an Organization has no data for", () => {
    const stats: GuildWrappedStats = {
      ...emptyYear,
      loots: {
        ...emptyYear.loots,
        total: 40,
        bestDay: { date: "2026-03-14", legends: 0, heroic: 0 },
      },
      standing: { percentile: 7, organizations: 812 },
    };

    expect(slidesOf(stats).map(({ id }) => id)).toEqual([
      "intro",
      "loots",
      "standing",
      "finale",
    ]);
  });

  it("names only the awards that have a winner", () => {
    const awards = slide(
      {
        ...emptyYear,
        awards: {
          ...emptyYear.awards,
          hardestWorker: { name: "Jarek", kills: 9000 },
          bestDuo: { names: ["Jarek", "Mira"], legends: 12 },
        },
      },
      "awards",
    );

    expect(awards?.rows.map((row) => row.value)).toEqual([
      "Jarek",
      "Jarek",
      "Mira",
    ]);
  });

  it("says since which month kills count when tracking began during the year", () => {
    const kills = (trackedSince: string | null) =>
      slide(
        {
          ...emptyYear,
          kills: { ...emptyYear.kills, total: 500, trackedSince },
        },
        "kills",
      )?.kicker;

    expect(kills("2026-05-31T22:30:00Z")).toContain("czerwca");
    expect(kills("2025-12-31T23:00:00Z")).toBe(kills(null));
  });
});
