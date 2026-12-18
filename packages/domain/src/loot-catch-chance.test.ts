import { describe, expect, it } from "bun:test";
import { lootCatchChance } from "./loot-catch-chance.js";

const hero = { type: "HERO", icon: "her/hero.gif" };

const mage = { prof: "MAGE" };

const paladin = { prof: "PALADIN" };

const warrior = { prof: "WARRIOR" };

const hunter = { prof: "HUNTER" };

const everyone = {
  prof: ["WARRIOR", "PALADIN", "HUNTER", "MAGE", "BLADE_DANCER", "TRACKER"],
};

const fight = (
  players: readonly { prof: string | null }[],
  npc: { type: string | null; icon: string | null } = hero,
) => ({ source: "FIGHT", npcs: [npc], players });

describe("lootCatchChance", () => {
  it("splits an item evenly between the party members who can wear it", () => {
    const party = fight([mage, mage, paladin, paladin, warrior]);

    expect(lootCatchChance(party, { prof: ["MAGE", "PALADIN"] }, mage)).toBe(
      0.25,
    );
  });

  it("gives the only member who can wear the item a certain catch", () => {
    const party = fight([hunter, mage, warrior]);

    expect(lootCatchChance(party, { prof: ["HUNTER"] }, hunter)).toBe(1);
  });

  it("splits an item nobody can wear evenly across the whole party", () => {
    const party = fight([mage, paladin, warrior, hunter]);

    expect(lootCatchChance(party, { prof: ["TRACKER"] }, mage)).toBe(0.25);
  });

  it("splits an item every profession can wear across the whole party", () => {
    expect(
      lootCatchChance(fight([mage, warrior, hunter]), everyone, mage),
    ).toBe(1 / 3);
  });

  it("gives a solo player a certain catch", () => {
    expect(lootCatchChance(fight([warrior]), { prof: ["MAGE"] }, warrior)).toBe(
      1,
    );
  });

  it("has no chance to show when the owner caught an item a wearer passed on", () => {
    const party = fight([hunter, mage]);

    expect(lootCatchChance(party, { prof: ["HUNTER"] }, mage)).toBeNull();
  });

  it("has no chance to show for personal colossus loot", () => {
    const colossus = { type: "COLOSSUS", icon: "kol/colossus.gif" };
    const eventColossus = { type: "COLOSSUS", icon: "evt/colossus.gif" };
    const party = [mage, warrior];

    expect(lootCatchChance(fight(party, colossus), everyone, mage)).toBeNull();
    expect(
      lootCatchChance(fight(party, eventColossus), everyone, mage),
    ).toBeNull();
  });

  it("draws hero trackers' colossus loot like other shared loot", () => {
    const trackersColossus = { type: "COLOSSUS", icon: "her/colossus.gif" };

    expect(
      lootCatchChance(fight([mage, warrior], trackersColossus), everyone, mage),
    ).toBe(0.5);
  });

  it("has no chance to show for loot outside a fight", () => {
    const chest = { source: "LOOTBOX", npcs: [], players: [mage, warrior] };

    expect(lootCatchChance(chest, everyone, mage)).toBeNull();
  });
});
