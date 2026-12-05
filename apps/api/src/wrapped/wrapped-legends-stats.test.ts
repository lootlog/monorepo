import { describe, expect, it } from "bun:test";
import type { LegendRow } from "./user-wrapped-stats.js";
import {
  mainLegendLanguage,
  namedInLanguage,
  pickRarestLegends,
  rankByLegends,
  withCurrentOwnerNames,
} from "./wrapped-legends-stats.js";

const legend = (
  lootId: number,
  itemId: number,
  droppedAt: string,
  itemName = `Przedmiot ${itemId}`,
  itemLanguage: LegendRow["itemLanguage"] = "pl",
): LegendRow => ({
  lootId,
  droppedAt,
  world: "tempest",
  location: "Krypta",
  itemId,
  itemLanguage,
  itemName,
  itemIcon: `${itemName}.gif`,
  npcName: "Renegat",
  npcIcon: null,
  npcType: "TITAN",
  ownerAccountId: 7,
  ownerCharacterId: null,
  ownerName: "Ja",
  solo: false,
});

describe("withCurrentOwnerNames", () => {
  it("shows a renamed character under its newest name on every legend it caught", () => {
    const caughtBy = (droppedAt: string, ownerName: string) => ({
      ...legend(1, 100, droppedAt),
      ownerCharacterId: 4,
      ownerName,
    });

    expect(
      withCurrentOwnerNames([
        caughtBy("2026-09-01T10:00:00.000Z", "Nowy nick"),
        caughtBy("2026-02-01T10:00:00.000Z", "Stary nick"),
        { ...legend(2, 100, "2026-10-01T10:00:00.000Z"), world: "luvia" },
      ]).map(({ ownerName }) => ownerName),
    ).toEqual(["Nowy nick", "Nowy nick", "Ja"]);
  });
});

describe("pickRarestLegends", () => {
  it("lists each item once by its earliest catch, whatever name it was recorded under, rarest first and the earlier drop first on a tie", () => {
    const rarest = pickRarestLegends(
      [
        legend(1, 100, "2026-01-05T10:00:00.000Z"),
        legend(2, 200, "2026-06-01T10:00:00.000Z", "Rare Ring", "en"),
        legend(3, 200, "2026-02-01T10:00:00.000Z", "Rzadki pierścień"),
        legend(4, 300, "2026-01-20T10:00:00.000Z"),
      ],
      [
        { itemId: 100, drops: 400 },
        { itemId: 200, drops: 3 },
        { itemId: 300, drops: 3 },
      ],
    );

    expect(
      rarest.map(({ legend: { lootId }, lootlogDrops }) => [
        lootId,
        lootlogDrops,
      ]),
    ).toEqual([
      [4, 3],
      [3, 3],
      [1, 400],
    ]);
  });

  it("keeps five items and counts the known catches of an item the cached totals have not seen yet", () => {
    const rarest = pickRarestLegends(
      [
        ...[1, 2, 3, 4, 5].map((itemId) =>
          legend(itemId, itemId, "2026-03-01T10:00:00.000Z"),
        ),
        legend(10, 9, "2026-12-01T10:00:00.000Z"),
        legend(11, 9, "2026-12-02T10:00:00.000Z"),
      ],
      [1, 2, 3, 4, 5].map((itemId) => ({ itemId, drops: 10 + itemId })),
    );

    expect(rarest).toHaveLength(5);
    expect(rarest[0]).toMatchObject({
      legend: { lootId: 10 },
      lootlogDrops: 2,
    });
    expect(rarest.map(({ legend: { itemId } }) => itemId)).not.toContain(5);
  });
});

describe("naming legends in one language", () => {
  const legends = [
    legend(1, 100, "2026-01-05T10:00:00.000Z"),
    legend(2, 300, "2026-01-06T10:00:00.000Z"),
    legend(3, 200, "2026-02-01T10:00:00.000Z", "Rare Ring", "en"),
    legend(4, 400, "2026-02-02T10:00:00.000Z", "Unseen Blade", "en"),
  ];

  it("renames a legend recorded in another language and keeps one the main language never saw", () => {
    const language = mainLegendLanguage(legends);

    expect(language).toBe("pl");
    expect(
      namedInLanguage(legends, "pl", [
        { itemId: 200, name: "Rzadki pierścień", icon: "pierscien.gif" },
      ]).map(({ itemName, itemIcon }) => [itemName, itemIcon]),
    ).toEqual([
      ["Przedmiot 100", "Przedmiot 100.gif"],
      ["Przedmiot 300", "Przedmiot 300.gif"],
      ["Rzadki pierścień", "pierscien.gif"],
      ["Unseen Blade", "Unseen Blade.gif"],
    ]);
  });

  it("keeps English names for a player whose legends are mostly English", () => {
    expect(
      mainLegendLanguage([
        legend(1, 100, "2026-01-05T10:00:00.000Z"),
        legend(2, 200, "2026-01-06T10:00:00.000Z", "Rare Ring", "en"),
        legend(3, 300, "2026-01-07T10:00:00.000Z", "Old Blade", "en"),
      ]),
    ).toBe("en");
  });
});

describe("rankByLegends", () => {
  const histogram = [
    { legends: 1, players: 500 },
    { legends: 4, players: 30 },
    { legends: 9, players: 2 },
  ];

  it("counts only players with strictly more legends as ahead", () => {
    expect(rankByLegends(histogram, 4)).toEqual({ players: 532, ahead: 2 });
  });

  it("gives no rank to someone who saw no legend", () => {
    expect(rankByLegends(histogram, 0)).toBeNull();
  });
});
