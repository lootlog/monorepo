import {
  canWearLootDrawItem,
  type LootDrawCandidate,
  type LootDrawItem,
} from "./loot-draw.js";
import { bossOrigin, strongestNpc } from "./npc-type.js";

type LootCatchChanceNpc = Readonly<{
  type: string | null;
  icon: string | null;
}>;

export type LootCatchChanceLoot = Readonly<{
  source: string;
  npcs: readonly LootCatchChanceNpc[];
  players: readonly LootDrawCandidate[];
}>;

const hasPersonalLoot = (npc: LootCatchChanceNpc) =>
  npc.type === "COLOSSUS" &&
  bossOrigin("COLOSSUS", npc.icon ?? "") !== "HERO_TRACKERS";

export const lootCatchChance = (
  loot: LootCatchChanceLoot,
  item: LootDrawItem,
  owner: LootDrawCandidate,
): number | null => {
  if (loot.source !== "FIGHT" || loot.players.length === 0) return null;

  const npc = strongestNpc(loot.npcs);

  if (npc && hasPersonalLoot(npc)) return null;

  const wearers = loot.players.filter((player) =>
    canWearLootDrawItem(item, player),
  ).length;

  if (wearers === 0) return 1 / loot.players.length;

  return canWearLootDrawItem(item, owner) ? 1 / wearers : null;
};
