import { groupBy, orderBy, uniqBy } from "es-toolkit";
import type {
  CatalogDropSourceDtoOutput,
  CatalogItemDtoOutput,
} from "@lootlog/client/catalog";
import { getNpcTypeStrengthRank } from "@lootlog/domain/npc-type";
import { monsterIdentity } from "@/lib/group-items-by-monster";
import { type NpcKind, npcKindOf } from "@/lib/npc-types";

const EVENT_BOSS_KINDS: ReadonlySet<NpcKind> = new Set([
  "TITAN",
  "EVENT_TITAN",
  "COLOSSUS",
  "EVENT_COLOSSUS",
  "HERO_TRACKERS",
  "HERO",
  "EVENT_HERO",
]);

export const isEventBoss = (monster: CatalogDropSourceDtoOutput) =>
  EVENT_BOSS_KINDS.has(npcKindOf(monster) ?? "NPC");

export type EventDropPool = {
  id: string;
  monsters: readonly CatalogDropSourceDtoOutput[];
  items: readonly CatalogItemDtoOutput[];
};

const monstersOf = (item: CatalogItemDtoOutput) =>
  orderBy(
    uniqBy(item.droppedBy, monsterIdentity),
    [({ type }) => getNpcTypeStrengthRank(type), ({ name }) => name],
    ["asc", "asc"],
  );

const poolId = (monsters: readonly CatalogDropSourceDtoOutput[]) => {
  const [first] = monsters;

  if (!first) return "event-other-items";

  return monsters.length === 1
    ? `event-monster-${first.key}`
    : `event-monsters-${first.key}-${monsters.length}`;
};

export const eventDropPools = (
  items: readonly CatalogItemDtoOutput[],
): EventDropPool[] => {
  const pools = Object.values(
    groupBy(items, (item) => monstersOf(item).map(monsterIdentity).join("\n")),
  ).flatMap((poolItems) => {
    const [first] = poolItems;

    if (!first) return [];

    const monsters = monstersOf(first);

    return [{ id: poolId(monsters), monsters, items: poolItems }];
  });

  return orderBy(
    pools,
    [
      ({ monsters }) => (monsters.length > 0 ? 0 : 1),
      ({ monsters }) => getNpcTypeStrengthRank(monsters[0]?.type),
      ({ monsters }) => monsters.length,
      ({ monsters }) => monsters[0]?.lvl ?? 0,
    ],
    ["asc", "asc", "desc", "desc"],
  );
};
