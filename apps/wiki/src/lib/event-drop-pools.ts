import { groupBy, orderBy, uniqBy } from "es-toolkit";
import type {
  CatalogDropSourceDtoOutput,
  CatalogItemDtoOutput,
} from "@lootlog/client/catalog";
import { getNpcTypeStrengthRank } from "@lootlog/domain/npc-type";
import { monsterIdentity } from "@/lib/group-items-by-monster";
import { type NpcKind, npcKindOf } from "@/lib/npc-types";

const EVENT_BOSS_GROUPS: Partial<Record<NpcKind, EventBossGroup>> = {
  TITAN: "titans",
  EVENT_TITAN: "titans",
  COLOSSUS: "colossi",
  EVENT_COLOSSUS: "colossi",
  HERO_TRACKERS: "colossi",
  HERO: "heroes",
  EVENT_HERO: "heroes",
};

export const EVENT_BOSS_GROUP_ORDER = ["titans", "colossi", "heroes"] as const;

type EventBossGroup = (typeof EVENT_BOSS_GROUP_ORDER)[number];

export const eventBossGroupOf = (monster: CatalogDropSourceDtoOutput) => {
  const kind = npcKindOf(monster);

  return kind ? EVENT_BOSS_GROUPS[kind] : undefined;
};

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
