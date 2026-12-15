import { orderBy } from "es-toolkit";
import {
  itemEventEditionEnd,
  itemEventLabels,
  itemEventSlug,
} from "@lootlog/domain/item-events";
import { itemStatValue } from "@lootlog/domain/item-stat";
import { getNpcTypeStrengthRank } from "@lootlog/domain/npc-type";
import type { DropSource } from "#src/items/item-drops";
import type { CatalogEventsResponseDto_Output } from "#src/http-api/contracts/catalog/schemas";

type EventItem = { stat: string; droppedBy?: DropSource[] } | undefined;

const EVENT_YEAR = /\b(\d{4})\b/;

export const EVENT_HEADLINE_BOSS_TYPES = [
  "TITAN",
  "COLOSSUS",
  "HERO",
  "EVENT_HERO",
];

const strongestDropSource = (sources: readonly DropSource[]) =>
  orderBy(
    sources,
    [({ type }) => getNpcTypeStrengthRank(type), ({ lvl }) => lvl ?? 0],
    ["asc", "desc"],
  )[0];

const headlineBossesOf = (item: EventItem) =>
  (item?.droppedBy ?? []).filter(({ type }) =>
    EVENT_HEADLINE_BOSS_TYPES.includes(type ?? ""),
  );

export const toCatalogEvents = (
  counts: ReadonlyArray<readonly [slug: string, itemCount: number]>,
  eventItems: ReadonlyArray<{
    highestLevel: EventItem;
    highestLevelBoss: EventItem;
  }>,
): CatalogEventsResponseDto_Output["events"] => {
  const events = counts.flatMap(([slug, itemCount], index) => {
    const { highestLevel: item, highestLevelBoss } = eventItems[index] ?? {};

    const name = itemEventLabels(
      itemStatValue(item?.stat ?? "", "etiquette") ?? "",
    ).find((label) => itemEventSlug(label) === slug);

    if (!name) return [];

    const boss =
      strongestDropSource(headlineBossesOf(highestLevelBoss)) ??
      strongestDropSource(item?.droppedBy ?? []);

    const year = EVENT_YEAR.exec(name)?.[1];

    return [
      {
        slug,
        name,
        year: year === undefined ? null : Number(year),
        itemCount,
        boss: boss ? { name: boss.name, icon: boss.icon } : null,
      },
    ];
  });

  return orderBy(
    events,
    [({ slug }) => itemEventEditionEnd(slug) ?? "", ({ name }) => name],
    ["desc", "asc"],
  );
};
