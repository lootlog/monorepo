import { playerSearchId } from "@lootlog/protocol/rabbit/events";
import { itemStatValue, joinItemStat } from "@lootlog/domain/item-stat";
import type { LootItemDto } from "#src/loots/query/loot-item";
import type { LootNpcDto } from "#src/loots/query/loot-npc";
import { parseRequiredProfessions } from "#src/loots/required-professions";
import type {
  itemSnapshotTable,
  playerSnapshotTable,
  npcSnapshotTable,
} from "#src/database/drizzle/loot.schema";

type LootItemWithSnapshot = {
  hid: string;
  instanceStat: string | null;
  itemSnapshot: typeof itemSnapshotTable.$inferSelect;
};

type LootPlayerWithSnapshot = {
  lvl: number | null;
  hpp: number | null;
  playerSnapshot: typeof playerSnapshotTable.$inferSelect;
};

type LootNpcWithSnapshot = {
  npcSnapshot: typeof npcSnapshotTable.$inferSelect;
};

const parseNumber = (
  value: number | string | null | undefined,
): number | null => {
  if (value === null || value === undefined) return null;
  const parsed = Number(value);

  return Number.isFinite(parsed) ? parsed : null;
};

export const mapItem = (lootItem: LootItemWithSnapshot): LootItemDto => {
  const statRaw = joinItemStat(
    lootItem.itemSnapshot.statRaw,
    lootItem.instanceStat,
  );

  const lvl =
    lootItem.itemSnapshot.lvl ??
    parseNumber(itemStatValue(statRaw, "lvl")) ??
    0;

  return {
    id: lootItem.itemSnapshot.itemId,
    hid: lootItem.hid,
    name: lootItem.itemSnapshot.name,
    icon: lootItem.itemSnapshot.icon,
    stat: statRaw,
    type: lootItem.itemSnapshot.itemType,
    rarity: lootItem.itemSnapshot.rarity,
    lvl,
    prof: parseRequiredProfessions(itemStatValue(statRaw, "reqp")),
  };
};

export const mapPlayer = (lootPlayer: LootPlayerWithSnapshot) => {
  const snapshot = lootPlayer.playerSnapshot;
  const accountId = parseNumber(snapshot.accountId);
  const characterId = parseNumber(snapshot.characterId);

  return {
    id: playerSearchId(
      characterId ?? snapshot.characterId,
      accountId ?? snapshot.accountId,
    ),
    name: snapshot.name,
    lvl: lootPlayer.lvl ?? null,
    prof: snapshot.prof,
    icon: snapshot.icon,
    characterId,
    accountId,
    hpp: lootPlayer.hpp,
  };
};

export const mapNpc = (lootNpc: LootNpcWithSnapshot): LootNpcDto => ({
  id: lootNpc.npcSnapshot.npcId,
  name: lootNpc.npcSnapshot.name,
  wt: lootNpc.npcSnapshot.wt ?? null,
  lvl: lootNpc.npcSnapshot.lvl ?? null,
  prof: lootNpc.npcSnapshot.prof ?? null,
  icon: lootNpc.npcSnapshot.icon,
  type: lootNpc.npcSnapshot.type,
  margonemType: lootNpc.npcSnapshot.margonemType ?? null,
});
