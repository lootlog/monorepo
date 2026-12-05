import { describe, expect, it } from "bun:test";
import {
  rankOrganization,
  summarizeLegendAwards,
  type PartyRow,
} from "./guild-wrapped-stats.js";
import type { LegendRow } from "./user-wrapped-stats.js";

const legend = (
  lootId: number,
  ownerCharacterId: number | null,
  solo = false,
): LegendRow => ({
  lootId,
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
  ownerAccountId: ownerCharacterId === null ? null : 0,
  ownerCharacterId,
  ownerName: null,
  solo,
});

const party = (lootId: number, ...characterIds: number[]): PartyRow[] =>
  characterIds.map((characterId) => ({
    lootId,
    accountId: 0,
    world: "tempest",
    characterId,
    name: `Gracz ${characterId}`,
  }));

describe("summarizeLegendAwards", () => {
  it("credits a solo legend to the lone fighter and pairs by shared legends", () => {
    const awards = summarizeLegendAwards(
      [legend(1, 7), legend(2, 7), legend(3, null, true), legend(4, null)],
      [...party(1, 7, 8), ...party(2, 7, 8), ...party(3, 9), ...party(4, 8, 9)],
    );

    expect(awards.luckiest).toEqual({ name: "Gracz 7", legends: 2 });
    expect(awards.bestDuo).toEqual({
      names: ["Gracz 7", "Gracz 8"],
      legends: 2,
    });
    expect(awards.unluckiest).toBeNull();
  });

  it("tells characters apart by world, not by a shared account or id", () => {
    const elsewhere = (lootId: number, characterId: number): PartyRow => ({
      lootId,
      accountId: 0,
      world: "narwhals",
      characterId,
      name: `Obcy ${characterId}`,
    });

    const awards = summarizeLegendAwards(
      [legend(1, 7), legend(2, 7), legend(3, null)],
      [...party(1, 7, 8), ...party(2, 7, 8), elsewhere(3, 7), elsewhere(3, 9)],
    );

    expect(awards.bestDuo).toEqual({
      names: ["Gracz 7", "Gracz 8"],
      legends: 2,
    });
    expect(awards.luckiest).toEqual({ name: "Gracz 7", legends: 2 });
  });

  it("names the lowest catch rate, not the busiest player, as unluckiest", () => {
    const loots = Array.from({ length: 30 }, (_, index) => index + 1);

    const awards = summarizeLegendAwards(
      loots.map((lootId) =>
        legend(lootId, lootId <= 18 ? 1 : lootId <= 28 ? 2 : 3),
      ),
      loots.flatMap((lootId) =>
        lootId <= 12 ? party(lootId, 1, 2, 3, 4) : party(lootId, 1, 2, 3),
      ),
    );

    expect(awards.unluckiest).toEqual({
      name: "Gracz 4",
      missed: 12,
      caught: 0,
    });
  });
});

describe("the unluckiest Member", () => {
  it("is not judged by Colossus legends, which nobody could have taken", () => {
    const loots = Array.from({ length: 12 }, (_, index) => index + 1);

    const awards = summarizeLegendAwards(
      loots.map((lootId) => ({ ...legend(lootId, 1), npcType: "COLOSSUS" })),
      loots.flatMap((lootId) => party(lootId, 1, 2)),
    );

    expect(awards.unluckiest).toBeNull();
    expect(awards.luckiest).toEqual({ name: "Gracz 1", legends: 12 });
  });
});

describe("rankOrganization", () => {
  const counts = Array.from({ length: 20 }, (_, index) => ({
    guildId: `guild-${index}`,
    loots: (20 - index) * 100,
  }));

  it("places an Organization among the others without naming them", () => {
    expect(rankOrganization(counts, "guild-0")).toEqual({
      percentile: 5,
      organizations: 20,
    });
    expect(rankOrganization(counts, "guild-9")?.percentile).toBe(50);
  });

  it("gives no standing when too few Organizations have loots", () => {
    expect(rankOrganization(counts.slice(0, 9), "guild-0")).toBeNull();
    expect(rankOrganization(counts, "missing")).toBeNull();
  });
});
