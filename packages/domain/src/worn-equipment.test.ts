import { describe, expect, it } from "bun:test";
import { wornEquipment } from "./worn-equipment.js";

const BOOTS = {
  tpl: 42779,
  cl: 10,
  stat: "ac=802;bonus=dz,182;crit=3;dz=182;enhancement_upgrade_lvl=5;lvl=280;rarity=legendary",
};

const ARMOR = {
  tpl: 19935,
  cl: 8,
  stat: "ac=2393;bonus=dz,173;enhancement_upgrade_lvl=3;lvl=274;rarity=legendary;socket_content=1;socket_injection_legbon=curse,311",
};

const TALISMAN = {
  tpl: 13345,
  cl: 22,
  stat: "lvl=300;rarity=heroic;respred=91",
};

const PLAIN_RING = { tpl: 50821, cl: 12, stat: "lvl=131;rarity=unique" };

describe("worn equipment", () => {
  it("puts every worn item in its slot with the upgrade it carries", () => {
    expect(
      wornEquipment([BOOTS, ARMOR, TALISMAN, PLAIN_RING], (tpl) =>
        tpl === ARMOR.tpl ? 271 : undefined,
      ),
    ).toEqual({
      items: { boots: 42779, armor: 19935, ring: 50821 },
      upgrades: {
        boots: { level: 5, bonus: "dz" },
        armor: { level: 3, reforge: 3, symbol: "curse" },
      },
    });
  });
});
