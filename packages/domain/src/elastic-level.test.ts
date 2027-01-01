import { describe, expect, it } from "bun:test";
import { elasticItemLevel, itemForCharacter } from "./elastic-level.js";

const gloves = (lvl: number, stat: string) => ({
  stat,
  lvl,
  rarity: "LEGENDARY",
  type: "GLOVES",
  elasticLevel: true,
});

const glovesAt187 = gloves(
  187,
  "ac=281;artisanbon=150;crit=2;da=55;evade=19;hp=3059;legbon=lastheal,187;lowevade=19;lvl=187;permbound;rarity=legendary;sa=148",
);

const glovesAt40 = gloves(
  40,
  "ac=38;artisanbon=150;crit=2;da=18;evade=4;hp=601;legbon=lastheal,40;lowevade=4;lvl=40;permbound;rarity=legendary;sa=38",
);

it("uses today's shield pierce block without changing the observed item or unrelated bonuses", () => {
  const shield = {
    type: "SHIELD",
    rarity: "LEGENDARY",
    lvl: 200,
    stat: "blok=60;pierceb=60;contra=60",
  };

  expect(itemForCharacter(shield, 200).stat).toBe(
    "blok=60;pierceb=50;contra=60",
  );
  expect(itemForCharacter({ ...shield, type: "ARMOR" }, 200).stat).toBe(
    "blok=60;pierceb=60;contra=60",
  );
  expect(itemForCharacter({ ...shield, stat: "pierceb=40" }, null).stat).toBe(
    "pierceb=40",
  );
});

describe("elastic items", () => {
  it("takes the highest level of the item class's ladder not above the looter's", () => {
    expect(elasticItemLevel("GLOVES", 53)).toBe(52);
    expect(elasticItemLevel("GLOVES", 42)).toBe(42);
    expect(elasticItemLevel("GLOVES", 298)).toBe(297);
    expect(elasticItemLevel("RING", 53)).toBe(51);
    expect(elasticItemLevel("ONE_HAND_WEAPON", 53)).toBe(50);
  });

  it("gives no item below level 40 or above 300", () => {
    expect(elasticItemLevel("GLOVES", 41)).toBe(40);
    expect(elasticItemLevel("RING", 12)).toBe(40);
    expect(elasticItemLevel("GLOVES", 300)).toBe(300);
    expect(elasticItemLevel("GLOVES", 473)).toBe(300);
  });

  it("shows an elastic item as a character of another level would loot it", () => {
    expect(itemForCharacter(glovesAt187, 41)).toEqual(glovesAt40);
  });

  it("shows an elastic item at 300 without a character level, whoever looted it last", () => {
    const glovesAt300 = gloves(
      300,
      "ac=600;artisanbon=150;crit=2;da=83;evade=30;hp=5310;legbon=lastheal,300;lowevade=30;lvl=300;permbound;rarity=legendary;sa=233",
    );

    expect(itemForCharacter(glovesAt40, null)).toEqual(glovesAt300);
    expect(itemForCharacter(glovesAt187, null)).toEqual(glovesAt300);
  });

  it("keeps items of fixed level as the catalog saw them", () => {
    const fixed = { ...glovesAt187, elasticLevel: false };

    expect(itemForCharacter(fixed, 41)).toBe(fixed);
    expect(itemForCharacter(fixed, null)).toBe(fixed);
  });

  it("scales a levelled blessing to the character's level", () => {
    const blessing = {
      stat: "crit=1;da=49;heal=143;lvl=82;rarity=unique",
      lvl: 82,
      rarity: "UNIQUE",
      type: "BLESS",
    };

    const scaled = itemForCharacter(blessing, 200);

    expect(scaled.lvl).toBe(200);
    expect(scaled.stat).toContain("da=108");
    expect(scaled.stat).toContain("lvl=200");
    expect(itemForCharacter(blessing, null)).toBe(blessing);
  });

  it("scales a blessing without a level from the level its stats were seen at", () => {
    const seenAt300 = {
      stat: "cansplit=0;da=83;heal=764;hp=2538;permbound;rarity=heroic;sa=83;ttl=120",
      lvl: 0,
      rarity: "HEROIC",
      type: "BLESS",
    };

    const seenAt60 = {
      ...seenAt300,
      stat: "cansplit=0;da=23;heal=102;hp=350;permbound;rarity=heroic;sa=23;ttl=120",
    };

    const legendary = {
      stat: "da=83;hp=2538;legbon=curse,300;rarity=legendary;sa=158;ttl=60",
      lvl: 0,
      rarity: "LEGENDARY",
      type: "BLESS",
    };

    expect(itemForCharacter(seenAt300, null).lvl).toBe(300);
    expect(itemForCharacter(seenAt60, null).lvl).toBe(60);
    expect(itemForCharacter(seenAt300, 100).stat).toBe(
      itemForCharacter(seenAt60, 100).stat,
    );
    expect(itemForCharacter(seenAt300, 100).stat).toContain("hp=616");
    expect(itemForCharacter(legendary, 100).stat).toContain("legbon=curse,100");
    expect(itemForCharacter(legendary, 100).stat).toContain("sa=58");
  });

  it("leaves a blessing whose stats do not depend on level unchanged", () => {
    const experience = {
      stat: "npc_expbon=50;permbound;rarity=unique;ttl=60",
      lvl: 0,
      rarity: "UNIQUE",
      type: "BLESS",
    };

    expect(itemForCharacter(experience, 200)).toBe(experience);
  });
});
