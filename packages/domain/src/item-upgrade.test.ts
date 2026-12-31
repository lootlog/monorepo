import { describe, expect, it } from "bun:test";
import { itemAtLevel } from "./item-level-scaling.js";
import {
  itemReforges,
  reforgeItem,
  upgradeBonusOptions,
  upgradedItemLevel,
  upgradeItemStat,
} from "./item-upgrade.js";
import {
  attackSpeedUpgrade,
  upgradedAttackSpeed,
} from "./item-upgrade-attack-speed.js";
import { itemUpgradeCost } from "./item-upgrade-cost.js";
import { decodeItemUpgrade } from "./item-upgrade-link.js";
import { itemStatValue } from "./item-stat.js";

const necklace = {
  stat: "act=5;binds;crit=3;da=122;evade=23;heal=514;lowcrit=4;lowevade=23;lvl=227;rarity=heroic;sa=178",
  lvl: 227,
  rarity: "HEROIC",
  type: "NECKLACE",
};

const sword = {
  stat: "abdest=551;acdmg=33;binds;crit=1;dmg=4793,5858;hp=1722;lvl=227;rarity=heroic;reqp=w;sa=122",
  lvl: 227,
  rarity: "HEROIC",
  type: "ONE_AND_HALF_HAND_WEAPON",
};

describe("item upgrade", () => {
  it("raises the virtual level by 3% of the item level per upgrade", () => {
    expect(upgradedItemLevel(227, 5)).toBe(262);
    expect(upgradedItemLevel(20, 1)).toBe(21);
  });

  it("computes bonuses at the virtual level from the number the item was given", () => {
    const upgraded = upgradeItemStat(necklace, { level: 5 });

    expect(itemStatValue(upgraded, "da")).toBe("139");
    expect(itemStatValue(upgraded, "sa")).toBe("205");
    expect(itemStatValue(upgraded, "heal")).toBe("628");
    expect(itemStatValue(upgraded, "crit")).toBe("3");
    expect(itemStatValue(upgraded, "lvl")).toBe("227");
    expect(itemStatValue(upgraded, "enhancement_upgrade_lvl")).toBe("5");
  });

  it("grows weapon damage with the rarity and level power", () => {
    expect(itemStatValue(upgradeItemStat(sword, { level: 5 }), "dmg")).toBe(
      "6050,7394",
    );
  });

  it("counts the base of life once, however many life bonuses an item has", () => {
    const helmet = {
      stat: "ac=771;artisanbon=150;da=82;hp=8607;lvl=297;permbound;rarity=heroic;sa=82",
      lvl: 297,
      rarity: "HEROIC",
      type: "HELMET",
    };

    expect(itemAtLevel(helmet, 42).stat).toBe(
      "ac=50;artisanbon=150;da=19;hp=977;lvl=42;permbound;rarity=heroic;sa=19",
    );
  });

  it("makes a legendary bonus as strong as the virtual level", () => {
    const upgraded = upgradeItemStat(
      {
        stat: "crit=4;legbon=lastheal,200;lvl=200;rarity=legendary",
        lvl: 200,
        rarity: "LEGENDARY",
        type: "NECKLACE",
      },
      { level: 5 },
    );

    expect(itemStatValue(upgraded, "legbon")).toBe("lastheal,230");
  });

  it("leaves items the game cannot upgrade as they are", () => {
    for (const item of [
      { ...necklace, stat: "da=12;lvl=19", lvl: 19 },
      { ...necklace, stat: `${necklace.stat};cursed` },
      { ...necklace, type: "BAG" },
    ]) {
      expect(upgradeItemStat(item, { level: 5, bonus: "ds" })).toBe(item.stat);
      expect(upgradeBonusOptions(item)).toEqual([]);
    }
  });

  it("upgrades quivers, which the game wears in the secondary hand", () => {
    const quiver = {
      stat: "acdmg=45;binds;crit=1;dz=105;evade=18;hp=2527;lvl=181;poison=81,253;rarity=heroic;reqp=h;sa=53",
      lvl: 181,
      rarity: "HEROIC",
      type: "QUIVER",
    };

    expect(
      itemStatValue(upgradeItemStat(quiver, { level: 5 }), "poison"),
    ).not.toBe(itemStatValue(quiver.stat, "poison"));
    expect(upgradeBonusOptions(quiver)).not.toEqual([]);
  });

  it("adds the chosen +5 bonus from the item's class pool at the virtual level", () => {
    const withStrength = upgradeItemStat(necklace, { level: 5, bonus: "ds" });

    expect(itemStatValue(withStrength, "bonus")).toBe("ds,150");
    expect(itemStatValue(withStrength, "ds")).toBe("150");
    expect(
      itemStatValue(
        upgradeItemStat(necklace, { level: 5, bonus: "heal" }),
        "heal",
      ),
    ).toBe("1249");
    expect(
      itemStatValue(
        upgradeItemStat(necklace, { level: 5, bonus: "acdmg" }),
        "bonus",
      ),
    ).toBeUndefined();
    expect(
      itemStatValue(
        upgradeItemStat(necklace, { level: 4, bonus: "ds" }),
        "bonus",
      ),
    ).toBeUndefined();
  });

  it("makes the +5 bonus one more of the item's bonuses, its base counted once", () => {
    const orb = {
      stat: "binds;crit=1;di=171;frost=220,2861;heal=764;lvl=300;manabon=80;rarity=heroic;reqp=m;resdmg=1;sa=83",
      lvl: 300,
      rarity: "HEROIC",
      type: "ORB_WEAPON",
    };

    const upgraded = upgradeItemStat(orb, { level: 5, bonus: "sa" });

    expect(itemStatValue(upgraded, "sa")).toBe("181");
    expect(itemStatValue(upgraded, "bonus")).toBe("sa,87");
    expect(
      upgradeBonusOptions(orb).find(({ key }) => key === "sa")?.value,
    ).toEqual([87]);
  });

  it("drains energy and mana by chance from weapons, as the game does since retiring steady drains", () => {
    const drainingSword = { ...sword, stat: `${sword.stat};enfatig=40,11` };

    const drainsEnergy = upgradeItemStat(drainingSword, {
      level: 5,
      bonus: "enfatig",
    });

    expect(itemStatValue(drainsEnergy, "enfatig")).toBe("80,12");
    expect(itemStatValue(drainsEnergy, "bonus")).toBe("enfatig,40,12");

    const drainsMana = upgradeItemStat(sword, { level: 5, bonus: "manafatig" });

    expect(itemStatValue(drainsMana, "manafatig")).toBe("40,27");
    expect(itemStatValue(drainsMana, "bonus")).toBe("manafatig,40,27");
    expect(upgradeBonusOptions(sword).map(({ key }) => key)).not.toContain(
      "manadest",
    );
  });

  it("opens shared links to the retired steady drains with the drain that replaced them", () => {
    expect(decodeItemUpgrade({ level: "5", bonus: "manadest" })).toEqual({
      level: 5,
      bonus: "manafatig",
    });
    expect(decodeItemUpgrade({ level: "5", bonus: "endest" })).toEqual({
      level: 5,
      bonus: "enfatig",
    });
  });

  it("grows native armor and absorption apart from the bonuses added to them", () => {
    const helmet = {
      stat: "absorb=3635;lvl=300;rarity=heroic;reqp=m",
      lvl: 300,
      rarity: "HEROIC",
      type: "HELMET",
    };

    expect(itemStatValue(upgradeItemStat(helmet, { level: 5 }), "absorb")).toBe(
      "4608",
    );
    expect(
      itemStatValue(
        upgradeItemStat(helmet, { level: 5, bonus: "absorb" }),
        "bonus",
      ),
    ).toBe("absorb,649");
  });

  it("offers stronger groups more often, three bonuses at a time", () => {
    const options = upgradeBonusOptions(necklace);

    const chanceOf = (key: string) =>
      options.find((option) => option.key === key)?.offerChance ?? 0;

    expect(options).toHaveLength(12);
    expect(
      options.reduce((sum, { offerChance }) => sum + offerChance, 0),
    ).toBeCloseTo(3);
    expect(chanceOf("ds")).toBeGreaterThan(chanceOf("critval"));
    expect(chanceOf("critval")).toBeGreaterThan(chanceOf("heal"));
  });
});

describe("attack speed at +5", () => {
  it("takes the +5 bonus that adds the most attack speed for the item's class", () => {
    expect(attackSpeedUpgrade(necklace)).toEqual({ level: 5, bonus: "dz" });
    expect(upgradedAttackSpeed(necklace)).toBe(2.628);
    expect(attackSpeedUpgrade(sword)).toEqual({ level: 5, bonus: "sa" });
    expect(upgradedAttackSpeed(sword)).toBe(2.05);
  });

  it("keeps the dropped attack speed of an item the game does not upgrade", () => {
    expect(
      upgradedAttackSpeed({
        stat: "lvl=15;sa=40",
        lvl: 15,
        rarity: "UNIQUE",
        type: "NECKLACE",
      }),
    ).toBe(0.4);
  });
});

describe("armor of several professions", () => {
  it("reads the professions in any order the item lists them", () => {
    const armor = (reqp: string) => ({
      stat: `ac=570;lvl=100;rarity=legendary;reqp=${reqp}`,
      lvl: 100,
      rarity: "LEGENDARY",
      type: "ARMOR",
    });

    const acAt200 = (reqp: string) =>
      itemStatValue(itemAtLevel(armor(reqp), 200).stat, "ac");

    expect(acAt200("wb")).toBe(acAt200("bw"));
    expect(acAt200("bw")).toBe("1570");
  });
});

describe("upgrade cost", () => {
  const item = (rarity: string, stat = "lvl=100") => ({
    stat,
    lvl: 100,
    rarity,
    type: "HELMET",
  });

  it("needs more points per level, scaled by rarity, and the +5 extras only at +5", () => {
    expect(itemUpgradeCost(item("COMMON"), 2)).toEqual({
      points: 588,
      essence: 0,
      gold: 0,
    });
    expect(itemUpgradeCost(item("LEGENDARY"), 5)).toEqual({
      points: 1_960_000,
      essence: 60,
      gold: 13_800_000,
    });
  });

  it("prices an upgraded item's points by its own formula", () => {
    expect(itemUpgradeCost(item("UPGRADED"), 5).points).toBe(294_000);
  });

  it("asks more breakdown currency of an item worth more in crafting", () => {
    expect(
      itemUpgradeCost(item("HEROIC", "artisanbon=250;lvl=100"), 5).essence,
    ).toBe(150);
  });

  it("costs nothing for an item the game does not upgrade", () => {
    expect(itemUpgradeCost({ ...item("HEROIC"), lvl: 15 }, 5)).toEqual({
      points: 0,
      essence: 0,
      gold: 0,
    });
  });
});

describe("item reforge", () => {
  const baton = {
    stat: "dmg=7157,8747;hp=2418;lvl=290;lvlnext=291;lvlupgcost=35;lvlupgs=9;rarity=heroic;reqp=w",
    lvl: 290,
    rarity: "HEROIC",
    type: "TWO_HAND_WEAPON",
  };

  it("raises the item level by one per reforge and recounts its stats from there", () => {
    const reforged = reforgeItem(baton, 4);

    expect(reforged.lvl).toBe(294);
    expect(reforged.stat).toBe(itemAtLevel(reforged, 294).stat);
    expect(Number(itemStatValue(reforged.stat, "hp"))).toBeGreaterThan(2418);
    expect(itemStatValue(reforged.stat, "lvlupgs")).toBe("5");
    expect(itemStatValue(reforged.stat, "lvlnext")).toBe("295");
  });

  it("stops at the reforges the item allows", () => {
    const maxed = reforgeItem(baton, 50);

    expect(itemReforges(baton)).toBe(9);
    expect(maxed.lvl).toBe(299);
    expect(itemStatValue(maxed.stat, "lvlupgs")).toBeUndefined();
    expect(itemStatValue(maxed.stat, "lvlnext")).toBeUndefined();
    expect(reforgeItem(necklace, 3)).toBe(necklace);
  });

  it("upgrades a reforged item from its new level", () => {
    expect(upgradeItemStat(baton, { reforge: 9, level: 5 })).toBe(
      upgradeItemStat(reforgeItem(baton, 9), { level: 5 }),
    );
  });
});
