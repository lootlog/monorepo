import { beforeAll, describe, expect, it } from "vitest";
import i18n, { loadWrappedTranslations } from "@/i18n/config";
import { partialYearStartMonth } from "./wrapped-format";
import { luckRows } from "./wrapped-screen";
import { buildWrappedScreens } from "./wrapped-screens";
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
    lootlogLegends: 0,
    bestDay: null,
    bestMonth: null,
    luckyWeekday: null,
    luckyHour: null,
    firstLegend: null,
    lastLegend: null,
    richestFight: null,
    longestDrought: null,
    luckyNpc: null,
    luckyMap: null,
    legendsCaught: 0,
    legendsToOthers: 0,
    topTaker: null,
    rarestLegends: [],
    legendRank: null,
    organizationLegendRank: null,
  },
  roster: { characterCount: 0, characters: [], forgotten: null, worlds: [] },
  kills: {
    trackedSince: null,
    total: 0,
    byType: [],
    distinctNpcs: 0,
    topNpcs: [],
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

const visitor = { isOwner: false, fallbackName: null };

const screenIds = (stats: WrappedStats) =>
  buildWrappedScreens(stats, i18n.t, owner).map((screen) => screen.id);

type Legend = WrappedStats["loots"]["rarestLegends"][number];

const legend = (itemName: string, lootlogDrops: number): Legend => ({
  itemName,
  itemIcon: "item.gif",
  npcName: "Renegat Baulus",
  npcIcon: null,
  npcType: "TITAN",
  world: "luvia",
  location: "Mroczny Przesmyk",
  droppedAt: "2026-07-27T13:30:00Z",
  partySize: 3,
  lootlogDrops,
  character: "Wilczur",
});

const withLegends = (rarestLegends: Legend[]): WrappedStats => ({
  ...emptyYear,
  loots: { ...emptyYear.loots, total: 40, legends: 9, rarestLegends },
});

beforeAll(loadWrappedTranslations);

describe("buildWrappedScreens", () => {
  it("tells no story about a year without any recorded activity", () => {
    expect(screenIds(emptyYear)).toEqual([]);
  });

  it("frames the chapters that have data with the intro and the title", () => {
    expect(
      screenIds({
        ...emptyYear,
        loots: { ...emptyYear.loots, total: 12, unique: 12 },
        people: { ...emptyYear.people, distinct: 3 },
      }),
    ).toEqual(["intro", "loots", "people", "titleTeaser", "title"]);
  });

  it("leaves out chapters whose numbers would all be zero", () => {
    expect(
      screenIds({
        ...emptyYear,
        loots: {
          ...emptyYear.loots,
          total: 5,
          bestDay: { date: "2026-03-14", legends: 0, heroic: 0 },
        },
        kills: {
          ...emptyYear.kills,
          total: 40,
          unluckiestNpc: {
            name: "Renegat",
            icon: null,
            world: "x",
            kills: 0,
            lootlogLegends: 0,
          },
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
    ).toEqual(["intro", "loots", "kills", "titleTeaser", "title"]);
  });

  it("counts the rarest legends down from the most common to the rarest", () => {
    const screens = buildWrappedScreens(
      withLegends([
        legend("Szaty", 6),
        legend("Krok", 67),
        legend("Pieczęć", 82),
      ]),
      i18n.t,
      owner,
    );

    expect(
      screens.flatMap((screen) =>
        screen.kind === "reveal" ? [[screen.name, screen.isBest]] : [],
      ),
    ).toEqual([
      ["Pieczęć", false],
      ["Krok", false],
      ["Szaty", true],
    ]);
    expect(screens.map((screen) => screen.id)).toEqual([
      "intro",
      "loots",
      "legends",
      "legendTeaser",
      "legend-3",
      "legend-2",
      "legend-1",
      "legendList",
      "titleTeaser",
      "title",
    ]);
  });

  it("shows a single caught legend without a countdown around it", () => {
    expect(screenIds(withLegends([legend("Szaty", 6)]))).toEqual([
      "intro",
      "loots",
      "legends",
      "legend-1",
      "titleTeaser",
      "title",
    ]);
  });
});

describe("the luck rows", () => {
  it("opens with the fight that dropped the most legends", () => {
    const [row] = luckRows(
      {
        ...emptyYear.loots,
        richestFight: { legends: 5, npcName: "Renegat Baulus" },
      },
      i18n.t,
      "wrapped.story.luck.firstLegend",
    );

    expect([row?.label, row?.value]).toEqual([
      "Rekord jednej walki, Renegat Baulus",
      "5 legend",
    ]);
  });
});

describe("the characters chapter", () => {
  const character = (
    name: string,
    world: string,
    loots: number,
    caught = 0,
  ) => ({
    name,
    icon: null,
    world,
    loots,
    legendsCaught: caught,
  });

  const withRoster = (
    characters: ReturnType<typeof character>[],
    worlds: string[],
  ): WrappedStats => ({
    ...emptyYear,
    loots: { ...emptyYear.loots, total: 100 },
    roster: {
      characterCount: characters.length,
      characters,
      forgotten: null,
      worlds: worlds.map((world) => ({ world, loots: 50, legends: 0 })),
    },
  });

  it("stays out of a year played on a single character", () => {
    expect(
      screenIds(withRoster([character("Mira", "luvia", 100)], ["luvia"])),
    ).toEqual(["intro", "loots", "titleTeaser", "title"]);
  });

  it("lists worlds only for a player on several and points out a character that out-caught the main one", () => {
    const main = character("Mira", "luvia", 80, 1);

    expect(
      screenIds(withRoster([main, character("Alt", "luvia", 20)], ["luvia"])),
    ).toEqual([
      "intro",
      "loots",
      "roster",
      "mainCharacter",
      "titleTeaser",
      "title",
    ]);
    expect(
      screenIds(
        withRoster(
          [
            main,
            character("Alt", "gordion", 15, 4),
            character("Bank", "tarhuna", 5),
          ],
          ["luvia", "gordion", "tarhuna"],
        ),
      ),
    ).toEqual([
      "intro",
      "loots",
      "roster",
      "mainCharacter",
      "rosterList",
      "worlds",
      "catcher",
      "titleTeaser",
      "title",
    ]);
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
      organizationLegendRank: { members: 40, place: 3 },
    },
    kills: {
      ...emptyYear.kills,
      total: 300,
      unluckiestNpc: {
        name: "Renegat Baulus",
        icon: null,
        world: "luvia",
        kills: 300,
        lootlogLegends: 12,
      },
    },
  };

  const screen = (id: string) =>
    buildWrappedScreens(sharedSponsor, i18n.t, visitor).find(
      (candidate) => candidate.id === id,
    );

  it("calls no NPC unlucky after too few kills to mean anything", () => {
    const ids = buildWrappedScreens(
      {
        ...sharedSponsor,
        kills: {
          ...sharedSponsor.kills,
          unluckiestNpc: {
            name: "Fovos",
            icon: null,
            world: "luvia",
            kills: 53,
            lootlogLegends: 253,
          },
        },
      },
      i18n.t,
      owner,
    ).map(({ id }) => id);

    expect(ids).not.toContain("unlucky");
    expect(ids).toContain("takenLegends");
  });

  it("counts the legends others took without naming who took the most", () => {
    const taken = screen("takenLegends");

    expect(taken?.kind === "number" && taken.sub).toBe(
      "Jedna osoba zgarnęła z nich 7 legend.",
    );
  });

  it("speaks of the missing player as someone in the title line", () => {
    const title = screen("title");

    expect(title?.kind === "title" && title.line).toBe(
      "Ktoś dziękuje za legendy (7) i prosi o więcej",
    );
  });

  it("ranks the owner among the Organization's legend leaders and tells a visitor none of it", () => {
    const ranked: WrappedStats = {
      ...sharedSponsor,
      loots: {
        ...sharedSponsor.loots,
        organizationLegendRank: {
          organization: "Wilki",
          members: 40,
          place: 2,
          legends: 9,
          leaders: [
            { name: "Lider", legends: 30 },
            { name: "Trzeci", legends: 4 },
          ],
        },
      },
    };

    const ranking = buildWrappedScreens(ranked, i18n.t, owner).find(
      (candidate) => candidate.id === "organizationRanking",
    );

    expect(
      ranking?.kind === "list" && ranking.rows.map((row) => row.label),
    ).toEqual(["Lider", "Ty", "Trzeci"]);
    expect(screen("organizationRanking")).toBeUndefined();
  });

  it("gives the place among Members without naming the Organization", () => {
    const rank = screen("organizationRank");

    expect(rank?.kind === "number" && [rank.lead, rank.headline.text]).toEqual([
      i18n.t("wrapped.story.organizationRank.lead_public"),
      i18n.t("wrapped.story.organizationRank.headline", { place: 3 }),
    ]);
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
