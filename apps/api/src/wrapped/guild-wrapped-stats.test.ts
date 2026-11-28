import { Capability } from "@lootlog/schema/permissions";
import { describe, expect, it } from "bun:test";
import {
  rankOrganization,
  summarizeLegendAwards,
  type GuildLegendRow,
  type PartyRow,
} from "./guild-wrapped-stats.js";

const legend = (
  lootId: number,
  ownerAccountId: number | null,
  solo = false,
): GuildLegendRow => ({
  lootId,
  droppedAt: "2026-03-01T12:00:00.000Z",
  world: "tempest",
  location: "Krypta",
  itemName: "Zguba",
  itemIcon: "zguba.gif",
  npcName: "Renegat",
  npcIcon: null,
  ownerAccountId,
  ownerName: null,
  solo,
});

const party = (lootId: number, ...accountIds: number[]): PartyRow[] =>
  accountIds.map((accountId) => ({
    lootId,
    accountId,
    name: `Gracz ${accountId}`,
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

describe("rankOrganization", () => {
  const counts = Array.from({ length: 20 }, (_, index) => ({
    guildId: `guild-${index}`,
    loots: (20 - index) * 100,
  }));

  const owner = [Capability.OWNER];

  it("places an Organization among the others without naming them", () => {
    expect(rankOrganization(counts, "guild-0", owner)).toEqual({
      percentile: 5,
      organizations: 20,
    });
    expect(rankOrganization(counts, "guild-9", owner)?.percentile).toBe(50);
  });

  it("gives no standing when too few Organizations have loots", () => {
    expect(rankOrganization(counts.slice(0, 9), "guild-0", owner)).toBeNull();
    expect(rankOrganization(counts, "missing", owner)).toBeNull();
  });

  it("hides the standing from a Member whose loot access comes from roles", () => {
    expect(
      rankOrganization(counts, "guild-0", [
        Capability.LOOTLOG_LOOTS_READ,
        Capability.LOOTLOG_LOOTS_HEROES_READ,
        Capability.LOOTLOG_LOOTS_TITANS_READ,
      ]),
    ).toBeNull();
  });
});
