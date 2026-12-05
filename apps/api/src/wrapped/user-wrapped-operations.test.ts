import { describe, expect, it } from "bun:test";
import {
  isWrappedCurrent,
  toPublicWrapped,
  type SharedWrapped,
} from "./user-wrapped-operations.js";
import { hasWrappedYearStarted } from "./user-wrapped.js";

const computed = (computedAt: string, complete = true) => ({
  computedAt: new Date(computedAt),
  year: 2026,
  complete,
});

describe("isWrappedCurrent", () => {
  it("recomputes a result older than a day while the year lasts", () => {
    const wrapped = computed("2026-12-17T10:00:00.000Z");

    expect(
      isWrappedCurrent(wrapped, new Date("2026-12-18T09:59:00.000Z")),
    ).toBe(true);
    expect(
      isWrappedCurrent(wrapped, new Date("2026-12-18T10:01:00.000Z")),
    ).toBe(false);
  });

  it("keeps a result for good only when computed a day after the Warsaw year ended", () => {
    const later = new Date("2028-03-01T00:00:00.000Z");

    expect(isWrappedCurrent(computed("2027-01-01T23:00:00.000Z"), later)).toBe(
      true,
    );
    expect(isWrappedCurrent(computed("2027-01-01T22:59:00.000Z"), later)).toBe(
      false,
    );
  });

  it("retries a result missing a section after an hour, even once the year ended", () => {
    const wrapped = computed("2027-01-05T10:00:00.000Z", false);

    expect(
      isWrappedCurrent(wrapped, new Date("2027-01-05T10:59:00.000Z")),
    ).toBe(true);
    expect(
      isWrappedCurrent(wrapped, new Date("2027-01-05T11:01:00.000Z")),
    ).toBe(false);
  });
});

describe("hasWrappedYearStarted", () => {
  it("opens a year at midnight in Warsaw, not in UTC", () => {
    expect(
      hasWrappedYearStarted(2027, new Date("2026-12-31T22:59:59.000Z")),
    ).toBe(false);
    expect(
      hasWrappedYearStarted(2027, new Date("2026-12-31T23:00:00.000Z")),
    ).toBe(true);
  });
});

describe("toPublicWrapped", () => {
  const drop = {
    itemName: "Zguba",
    itemIcon: "zguba.gif",
    npcName: "Renegat",
    world: "tempest",
    droppedAt: "2026-03-01T12:00:00.000Z",
  };

  const teammate = {
    name: "Druh z ekipy",
    profession: "w",
    icon: null,
    loots: 40,
    legends: 3,
  };

  const shared: SharedWrapped = {
    title: "nightShift",
    style: "forge",
    computedAt: new Date("2026-12-17T10:00:00.000Z"),
    payload: {
      year: 2026,
      character: { name: "Wlasciciel", icon: null, world: "tempest" },
      loots: {
        total: 120,
        unique: 80,
        heroic: 30,
        legends: 4,
        bestDay: null,
        bestMonth: null,
        luckyWeekday: null,
        luckyHour: null,
        firstLegend: drop,
        lastLegend: drop,
        richestFight: null,
        longestDrought: null,
        luckyNpc: null,
        luckyMap: null,
        legendsCaught: 1,
        legendsToOthers: 3,
        topTaker: { name: "Zabierajacy Legendy", legends: 3 },
        rarestLegends: [],
        legendRank: { players: 900, ahead: 12 },
        lootlogLegends: 0,
        organizationLegendRank: {
          organization: "Tajna Organizacja",
          members: 40,
          place: 3,
          legends: 9,
          leaders: [{ name: "Tajny Lider", legends: 30 }],
        },
      },
      roster: {
        characterCount: 0,
        characters: [],
        forgotten: null,
        worlds: [],
      },
      kills: {
        trackedSince: null,
        total: 900,
        byType: [],
        distinctNpcs: 12,
        months: [],
        recordDay: null,
        recordHour: null,
        longestMarathonHours: 3,
        longestDayStreak: 5,
        unluckiestNpc: null,
        topNpcs: [],
        characters: [
          {
            world: "tempest",
            characterId: "character-4821",
            name: "Wlasciciel",
            icon: null,
            kills: 900,
          },
        ],
      },
      people: { distinct: 1, crew: [teammate], bestDuo: teammate },
      pvp: {
        battles: 20,
        wins: 12,
        losses: 8,
        longestWinStreak: 4,
        damageDealt: 1000,
        criticalHits: 10,
        evasions: 5,
        blocks: 2,
        nemesis: { name: "Pogromca", losses: 6 },
        favouriteVictim: { name: "Ofiara", wins: 9 },
        giantSlain: { name: "Olbrzym", levelGap: 40 },
        legendaryBonuses: [],
      },
      online: null,
    },
  };

  it("publishes the owner and teammates but no opponent, taker, Organization or character id", () => {
    const published = toPublicWrapped(shared);
    const text = JSON.stringify(published);

    for (const hidden of [
      "Pogromca",
      "Ofiara",
      "Olbrzym",
      "Zabierajacy Legendy",
      "Tajna Organizacja",
      "character-4821",
      "characterId",
    ])
      expect(text).not.toContain(hidden);

    expect(published.people.crew).toEqual([teammate]);
    expect(published.character?.name).toBe("Wlasciciel");
    expect(published.pvp?.nemesis).toEqual({ losses: 6 });
    expect(published.pvp?.favouriteVictim).toEqual({ wins: 9 });
    expect(published.pvp?.giantSlain).toEqual({ levelGap: 40 });
    expect(published.loots.topTaker).toEqual({ legends: 3 });
    expect(published.loots.legendRank).toEqual({ players: 900, ahead: 12 });
    expect(published.loots.organizationLegendRank).toEqual({
      members: 40,
      place: 3,
    });
  });
});
