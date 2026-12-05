import type { GameVersion } from "@lootlog/schema/game-version";
import { countBy, groupBy, maxBy, sumBy } from "es-toolkit";
import type { PartyRow } from "./guild-wrapped-stats.js";
import type { LegendRow } from "./user-wrapped-stats.js";

const RAREST_LEGENDS = 5;

export type LegendItemDrops = {
  readonly itemId: number;
  readonly drops: number;
};

export type LegendItemName = {
  readonly itemId: number;
  readonly name: string;
  readonly icon: string;
};

export type LegendsHistogram = ReadonlyArray<{
  readonly legends: number;
  readonly players: number;
}>;

export type RarestLegend = {
  readonly legend: LegendRow;
  readonly lootlogDrops: number;
};

const droppedAt = (legend: LegendRow) => Date.parse(legend.droppedAt);

const ownerKey = (legend: LegendRow) =>
  `${legend.world}:${legend.ownerCharacterId}`;

export const withCurrentOwnerNames = (
  legends: readonly LegendRow[],
): LegendRow[] => {
  const current = new Map(
    legends
      .filter((legend) => legend.ownerCharacterId !== null)
      .toSorted((left, right) => droppedAt(left) - droppedAt(right))
      .map((legend) => [ownerKey(legend), legend.ownerName]),
  );

  return legends.map((legend) => ({
    ...legend,
    ownerName:
      legend.ownerCharacterId === null
        ? legend.ownerName
        : (current.get(ownerKey(legend)) ?? legend.ownerName),
  }));
};

export const mainLegendLanguage = (
  legends: readonly LegendRow[],
): GameVersion | null => {
  const rows = countBy(legends, (legend) => legend.itemLanguage);

  return (
    maxBy(["pl", "en"] as const, (language) => rows[language] ?? 0) ?? null
  );
};

export const namedInLanguage = (
  legends: readonly LegendRow[],
  language: GameVersion,
  names: readonly LegendItemName[],
): LegendRow[] => {
  const nameOf = new Map(names.map((entry) => [entry.itemId, entry]));

  return legends.map((legend) => {
    const named = nameOf.get(legend.itemId);

    return legend.itemLanguage === language || !named
      ? legend
      : {
          ...legend,
          itemLanguage: language,
          itemName: named.name,
          itemIcon: named.icon,
        };
  });
};

export const pickRarestLegends = (
  legends: readonly LegendRow[],
  itemDrops: readonly LegendItemDrops[],
): RarestLegend[] => {
  const dropsOf = new Map(
    itemDrops.map((entry) => [entry.itemId, entry.drops]),
  );

  return Object.values(groupBy(legends, (legend) => legend.itemId))
    .flatMap((catches) => {
      const [earliest] = catches.toSorted(
        (left, right) => droppedAt(left) - droppedAt(right),
      );

      return earliest
        ? [
            {
              legend: earliest,
              lootlogDrops: Math.max(
                dropsOf.get(earliest.itemId) ?? 0,
                new Set(catches.map((legend) => legend.lootId)).size,
              ),
            },
          ]
        : [];
    })
    .toSorted(
      (left, right) =>
        left.lootlogDrops - right.lootlogDrops ||
        droppedAt(left.legend) - droppedAt(right.legend),
    )
    .slice(0, RAREST_LEGENDS);
};

export const describeRarestLegend = (
  { legend, lootlogDrops }: RarestLegend,
  party: readonly PartyRow[],
) => ({
  itemName: legend.itemName,
  itemIcon: legend.itemIcon,
  npcName: legend.npcName,
  npcIcon: legend.npcIcon,
  npcType: legend.npcType,
  world: legend.world,
  location: legend.location,
  droppedAt: legend.droppedAt,
  partySize: party.length,
  lootlogDrops,
});

export const rankByLegends = (histogram: LegendsHistogram, legends: number) =>
  legends > 0
    ? {
        players: sumBy(histogram, (entry) => entry.players),
        ahead: sumBy(
          histogram.filter((entry) => entry.legends > legends),
          (entry) => entry.players,
        ),
      }
    : null;
