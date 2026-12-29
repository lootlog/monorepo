import { WarriorRoster } from "@lootlog/battle-processor/warrior";
import type { BattleWarrior } from "./battle-types";

export const createBattleWarrior = (
  overrides: Partial<BattleWarrior> = {},
): BattleWarrior => {
  const roster = new WarriorRoster();

  roster.add("warrior-1", {
    originalId: 1,
    name: "Warrior",
    lvl: 0,
    prof: "w",
    icon: "",
    team: 0,
  });

  const [warrior] = roster.byId.values();

  if (!warrior) throw new Error("The roster did not keep the warrior");

  return { ...warrior, originalId: "warrior-1", ...overrides };
};
