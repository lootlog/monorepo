import { describe, expect, it } from "bun:test";
import {
  summarizeKillHours,
  summarizeKillNpcs,
  summarizeLegends,
  summarizeLootHours,
  type LegendRow,
} from "./user-wrapped-stats.js";

const legend = (overrides: Partial<LegendRow>): LegendRow => ({
  droppedAt: "2026-03-01T12:00:00.000Z",
  world: "tempest",
  location: "Krypta",
  itemName: "Zguba",
  itemIcon: "zguba.gif",
  npcName: "Renegat",
  npcIcon: null,
  ownerAccountId: null,
  ownerName: null,
  solo: false,
  ...overrides,
});

describe("summarizeLegends", () => {
  it("counts a legend for the user only when the share or a solo fight proves it", () => {
    const summary = summarizeLegends(
      [
        legend({ ownerAccountId: 7, ownerName: "Ja" }),
        legend({ solo: true }),
        legend({}),
        legend({ ownerAccountId: 9, ownerName: "Xardaz" }),
        legend({ ownerAccountId: 9, ownerName: "Xardaz" }),
        legend({ ownerAccountId: 5, ownerName: "Morrigan" }),
      ],
      new Set([7]),
    );

    expect(summary.legendsCaught).toBe(2);
    expect(summary.legendsToOthers).toBe(3);
    expect(summary.topTaker).toEqual({ name: "Xardaz", legends: 2 });
  });

  it("finds the shortest and longest gap whatever order the rows arrive in", () => {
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
    expect(summary.doubleHit?.seconds).toBe(660);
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
  it("names the most killed NPC that gave no legend on that world", () => {
    const npc = (world: string, name: string, kills: number) => ({
      world,
      name,
      type: "ELITE2" as const,
      icon: null,
      kills,
    });

    const summary = summarizeKillNpcs(
      [
        npc("tempest", "Renegat", 900),
        npc("nerthus", "Renegat", 400),
        npc("tempest", "Orlica", 100),
      ],
      [{ world: "tempest", npcName: "Renegat" }],
    );

    expect(summary.unluckiestNpc).toMatchObject({
      world: "nerthus",
      name: "Renegat",
      kills: 400,
    });
    expect(summary.distinctNpcs).toBe(2);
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
