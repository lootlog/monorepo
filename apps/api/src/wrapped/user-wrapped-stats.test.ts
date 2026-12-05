import { describe, expect, it } from "bun:test";
import {
  summarizeKillHours,
  summarizeKillNpcs,
  summarizeLegends,
  summarizeLootHours,
  summarizeLootPresence,
  summarizeRoster,
  type LegendRow,
} from "./user-wrapped-stats.js";

const legend = (overrides: Partial<LegendRow>): LegendRow => ({
  lootId: 1,
  droppedAt: "2026-03-01T12:00:00.000Z",
  world: "tempest",
  location: "Krypta",
  itemId: 1,
  itemLanguage: "pl",
  itemName: "Zguba",
  itemIcon: "zguba.gif",
  npcName: "Renegat",
  npcIcon: null,
  npcType: null,
  ownerAccountId: null,
  ownerCharacterId: null,
  ownerName: null,
  solo: false,
  ...overrides,
});

describe("summarizeLegends", () => {
  it("counts a legend for the user only when the share or a solo fight proves it", () => {
    const summary = summarizeLegends(
      [
        legend({ ownerAccountId: 7, ownerCharacterId: 7, ownerName: "Ja" }),
        legend({ solo: true }),
        legend({}),
        legend({ ownerAccountId: 9, ownerCharacterId: 9, ownerName: "Xardaz" }),
        legend({ ownerAccountId: 9, ownerCharacterId: 9, ownerName: "Xardaz" }),
        legend({
          ownerAccountId: 5,
          ownerCharacterId: 5,
          ownerName: "Morrigan",
        }),
      ],
      new Set([7]),
    );

    expect(summary.legendsCaught).toBe(2);
    expect(summary.legendsToOthers).toBe(3);
    expect(summary.topTaker).toEqual({ name: "Xardaz", legends: 2 });
  });

  it("counts no Colossus legend as taken, because its loot is assigned before anyone can take it", () => {
    const summary = summarizeLegends(
      [
        legend({
          ownerAccountId: 9,
          ownerCharacterId: 9,
          ownerName: "Xardaz",
          npcType: "COLOSSUS",
        }),
        legend({
          ownerAccountId: 9,
          ownerCharacterId: 9,
          ownerName: "Xardaz",
          npcType: "COLOSSUS",
        }),
        legend({
          ownerAccountId: 5,
          ownerCharacterId: 5,
          ownerName: "Morrigan",
          npcType: "ELITE2",
        }),
      ],
      new Set([7]),
    );

    expect(summary.legendsToOthers).toBe(1);
    expect(summary.topTaker).toEqual({ name: "Morrigan", legends: 1 });
  });

  it("names the character that took the most, even when unrelated characters share an account", () => {
    const taken = (ownerCharacterId: number, ownerName: string, day: number) =>
      legend({
        ownerAccountId: 0,
        ownerCharacterId,
        ownerName,
        droppedAt: `2026-03-0${day}T12:00:00.000Z`,
      });

    const summary = summarizeLegends(
      [taken(1, "Verix", 1), taken(1, "Verix", 2), taken(2, "Obcy", 3)],
      new Set([7]),
    );

    expect(summary.topTaker).toEqual({ name: "Verix", legends: 2 });
  });

  it("names the fight that dropped the most legends and none when every legend fell alone", () => {
    const fromFight = (lootId: number, npcName: string) =>
      legend({ lootId, npcName });

    expect(
      summarizeLegends(
        [
          fromFight(1, "Lowca"),
          fromFight(2, "Tytan"),
          fromFight(2, "Tytan"),
          fromFight(2, "Tytan"),
          fromFight(3, "Lowca"),
          fromFight(3, "Lowca"),
        ],
        new Set(),
      ).richestFight,
    ).toMatchObject({ legends: 3, npcName: "Tytan" });
    expect(
      summarizeLegends(
        [fromFight(1, "Lowca"), fromFight(2, "Tytan")],
        new Set(),
      ).richestFight,
    ).toBeNull();
  });

  it("picks the lucky monster and map that beat their share of all Lootlog legends", () => {
    const fromEvent = Array.from({ length: 6 }, (_, lootId) =>
      legend({ lootId, npcName: "Kolos", location: "Arena" }),
    );

    const fromFavourite = Array.from({ length: 4 }, (_, index) =>
      legend({ lootId: 10 + index, npcName: "Renegat", location: "Krypta" }),
    );

    const summary = summarizeLegends(
      [...fromEvent, ...fromFavourite],
      new Set(),
      {
        npcs: [
          { name: "Kolos", drops: 900 },
          { name: "Renegat", drops: 100 },
        ],
        maps: [
          { name: "Arena", drops: 900 },
          { name: "Krypta", drops: 100 },
        ],
      },
    );

    expect(summary.luckyNpc).toMatchObject({ name: "Renegat", legends: 4 });
    expect(summary.luckyMap).toEqual({ name: "Krypta", legends: 4 });
  });

  it("keeps the most common monster when none gave three legends", () => {
    const summary = summarizeLegends(
      [
        legend({ lootId: 1, npcName: "Kolos" }),
        legend({ lootId: 2, npcName: "Kolos" }),
        legend({ lootId: 3, npcName: "Renegat" }),
      ],
      new Set(),
      {
        npcs: [
          { name: "Kolos", drops: 900 },
          { name: "Renegat", drops: 100 },
        ],
        maps: [],
      },
    );

    expect(summary.luckyNpc).toMatchObject({ name: "Kolos", legends: 2 });
  });

  it("finds the longest gap whatever order the rows arrive in", () => {
    const summary = summarizeLegends(
      [
        legend({ droppedAt: "2026-03-20T10:00:00.000Z", itemName: "C" }),
        legend({ droppedAt: "2026-03-01T10:00:00.000Z", itemName: "A" }),
        legend({ droppedAt: "2026-03-01T10:11:00.000Z", itemName: "B" }),
      ],
      new Set(),
    );

    expect(summary.firstLegend?.itemName).toBe("A");
    expect(summary.lastLegend?.itemName).toBe("C");
    expect(summary.longestDrought).toEqual({
      days: 18,
      from: "2026-03-01",
      to: "2026-03-20",
    });
  });
});

describe("summarizeKillHours", () => {
  it("assigns late UTC hours to the next Warsaw day and counts unbroken runs", () => {
    const hour = (start: string, kills: number) => ({
      start: new Date(start),
      kills,
    });

    const summary = summarizeKillHours([
      hour("2026-07-01T21:00:00.000Z", 5),
      hour("2026-07-01T22:00:00.000Z", 40),
      hour("2026-07-01T23:00:00.000Z", 30),
      hour("2026-07-03T10:00:00.000Z", 9),
      hour("2026-07-04T10:00:00.000Z", 0),
    ]);

    expect(summary.recordDay).toEqual({ date: "2026-07-02", kills: 70 });
    expect(summary.recordHour?.kills).toBe(40);
    expect(summary.longestMarathonHours).toBe(3);
    expect(summary.longestDayStreak).toBe(3);
    expect(summary.months[6]).toEqual({ month: 7, kills: 84 });
  });
});

describe("summarizeKillNpcs", () => {
  const npc = (world: string, name: string, kills: number) => ({
    world,
    name,
    type: "ELITE2" as const,
    icon: null,
    kills,
  });

  it("never calls a player unlucky on an Elite III, which events hand to nearly everyone", () => {
    const summary = summarizeKillNpcs(
      [
        { ...npc("tempest", "Eventowa", 900), type: "ELITE3" },
        npc("tempest", "Orlica", 100),
      ],
      [],
      [
        { name: "Eventowa", drops: 400 },
        { name: "Orlica", drops: 12 },
      ],
    );

    expect(summary.unluckiestNpc?.name).toBe("Orlica");
    expect(summary.topNpcs[0]?.name).toBe("Eventowa");
  });

  it("names the most killed NPC that gave no legend on any world", () => {
    const summary = summarizeKillNpcs(
      [
        npc("tempest", "Renegat", 900),
        npc("nerthus", "Renegat", 400),
        npc("tempest", "Orlica", 100),
      ],
      [{ npcName: "Renegat" }],
      [
        { name: "Renegat", drops: 40 },
        { name: "Orlica", drops: 12 },
      ],
    );

    expect(summary.unluckiestNpc).toEqual({
      world: "tempest",
      name: "Orlica",
      icon: null,
      kills: 100,
      lootlogLegends: 12,
    });
    expect(summary.distinctNpcs).toBe(2);
    expect(summary.topNpcs.map(({ kills }) => kills)).toEqual([900, 400, 100]);
  });

  it("skips an NPC that hardly ever gives a legend to anyone", () => {
    const summary = summarizeKillNpcs(
      [npc("tempest", "Marlloth", 900), npc("tempest", "Orlica", 100)],
      [],
      [
        { name: "Marlloth", drops: 1 },
        { name: "Orlica", drops: 12 },
      ],
    );

    expect(summary.unluckiestNpc).toMatchObject({ name: "Orlica" });
  });
});

describe("summarizeLootHours", () => {
  const hour = (at: string, legends: number, heroic: number) => ({
    hour: at,
    loots: 1,
    unique: 0,
    heroic,
    legends,
  });

  it("ranks a day by legends before heroics", () => {
    const summary = summarizeLootHours([
      hour("2026-03-14T20", 1, 0),
      hour("2026-03-14T21", 1, 2),
      hour("2026-03-15T09", 1, 30),
    ]);

    expect(summary.bestDay).toEqual({
      date: "2026-03-14",
      legends: 2,
      heroic: 2,
    });
    expect(summary.luckyWeekday).toEqual({ weekday: 6, legends: 2 });
  });

  it("reports no lucky weekday or hour for a year without legends", () => {
    const summary = summarizeLootHours([hour("2026-03-14T20", 0, 4)]);

    expect(summary.luckyWeekday).toBeNull();
    expect(summary.luckyHour).toBeNull();
    expect(summary.bestDay?.heroic).toBe(4);
  });
});

describe("summarizeRoster", () => {
  const character = (
    name: string,
    world: string,
    loots: number,
    characterId = 1,
  ) => ({
    characterId,
    name,
    icon: null,
    world,
    loots,
  });

  it("credits a caught legend to the same character on the same world, whatever it was called then", () => {
    const roster = summarizeRoster(
      [character("Mira", "luvia", 5, 4), character("Mira", "gordion", 90, 4)],
      [],
      [
        legend({ lootId: 1, world: "luvia", ownerCharacterId: 4 }),
        legend({
          lootId: 2,
          world: "luvia",
          ownerCharacterId: 4,
          ownerName: "Mira przed zmianą",
        }),
        legend({ lootId: 3, world: "gordion" }),
      ],
    );

    expect(
      roster.characters.map(({ world, legendsCaught }) => [
        world,
        legendsCaught,
      ]),
    ).toEqual([
      ["gordion", 0],
      ["luvia", 2],
    ]);
  });

  it("names a forgotten character only when there are enough to forget one", () => {
    const three = [
      character("A", "luvia", 30),
      character("B", "luvia", 20),
      character("C", "luvia", 1),
    ];

    expect(summarizeRoster(three, [], []).forgotten).toBeNull();
    expect(
      summarizeRoster([...three, character("D", "gordion", 2)], [], [])
        .forgotten?.name,
    ).toBe("C");
  });
});

describe("summarizeLootPresence", () => {
  const loots = (
    accountId: number,
    firstLootId: number,
    submitted: number,
    missed: number,
  ) =>
    Array.from({ length: submitted + missed }, (_, index) => ({
      lootId: firstLootId + index,
      accountId,
      submitted: index < submitted,
    }));

  it("counts only the loots the user's own client sent and owns the accounts where those are the majority", () => {
    const presence = summarizeLootPresence([
      ...loots(7, 100, 8, 2),
      ...loots(9, 200, 1, 9),
      ...loots(11, 300, 0, 4),
    ]);

    expect(presence.lootIds.toSorted()).toEqual([
      100, 101, 102, 103, 104, 105, 106, 107, 200,
    ]);
    expect(presence.ownAccountIds).toEqual([7]);
    expect(presence.ownCharacterLootIds.toSorted()).toEqual([
      100, 101, 102, 103, 104, 105, 106, 107, 108, 109,
    ]);
  });

  it("counts a fight once when two of the user's accounts stood in it", () => {
    const presence = summarizeLootPresence([
      { lootId: 1, accountId: 7, submitted: true },
      { lootId: 1, accountId: 9, submitted: true },
    ]);

    expect(presence.lootIds).toEqual([1]);
    expect(presence.ownAccountIds.toSorted()).toEqual([7, 9]);
  });

  it("falls back to the account played most when the user's client sent no majority anywhere", () => {
    const presence = summarizeLootPresence([
      ...loots(7, 100, 2, 8),
      ...loots(9, 200, 4, 6),
    ]);

    expect(presence.ownAccountIds).toEqual([9]);
  });

  it("owns nothing when the user's client sent no loot", () => {
    expect(summarizeLootPresence(loots(7, 100, 0, 3))).toEqual({
      lootIds: [],
      ownAccountIds: [],
      ownCharacterLootIds: [],
    });
  });
});
