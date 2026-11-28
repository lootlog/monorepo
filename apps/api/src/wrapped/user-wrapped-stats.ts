import { groupBy, sumBy } from "es-toolkit";
import type { NpcTypeEnum } from "@lootlog/schema/npc-type";
import { comparePolish } from "@lootlog/domain/locale";
import type { UserWrappedResponse } from "#src/contracts/loots/wrapped-schemas";
import { DAY_MS, HOUR_MS, toStatsDate } from "#src/kills/kill-stats-period";

const CREW_SIZE = 10;

export type LootHour = {
  readonly hour: string;
  readonly loots: number;
  readonly unique: number;
  readonly heroic: number;
  readonly legends: number;
};

export type LegendRow = {
  readonly droppedAt: string;
  readonly world: string;
  readonly location: string;
  readonly itemName: string;
  readonly itemIcon: string;
  readonly npcName: string | null;
  readonly npcIcon: string | null;
  readonly ownerAccountId: number | null;
  readonly ownerName: string | null;
  readonly solo: boolean;
};

export type KillNpc = {
  readonly world: string;
  readonly name: string;
  readonly type: NpcTypeEnum;
  readonly icon: string | null;
  readonly kills: number;
};

export type KillHour = { readonly start: Date; readonly kills: number };

export type TeammateRow = {
  readonly name: string;
  readonly profession: string | null;
  readonly icon: string | null;
  readonly loots: number;
  readonly legends: number;
};

type Luck = { readonly legends: number; readonly heroic: number };

const sumLuck = (rows: readonly LootHour[]): Luck => ({
  legends: sumBy(rows, (row) => row.legends),
  heroic: sumBy(rows, (row) => row.heroic),
});

const luckiest = <T extends Luck>(entries: readonly T[]) =>
  entries
    .filter((entry) => entry.legends + entry.heroic > 0)
    .toSorted(
      (left, right) =>
        right.legends - left.legends || right.heroic - left.heroic,
    )
    .at(0) ?? null;

const isoWeekday = (date: string) =>
  ((new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;

const groupLuck = (
  hours: readonly LootHour[],
  key: (hour: LootHour) => string,
) =>
  Object.entries(groupBy(hours, key)).map(
    ([group, rows]) => [group, sumLuck(rows)] as const,
  );

export const summarizeLootHours = (hours: readonly LootHour[]) => {
  const day = (hour: LootHour) => hour.hour.slice(0, 10);

  const legendary = <T extends Luck>(entry: T | null) =>
    entry && entry.legends > 0 ? entry : null;

  const luckyWeekday = legendary(
    luckiest(
      groupLuck(hours, (hour) => String(isoWeekday(day(hour)))).map(
        ([weekday, luck]) => ({ weekday: Number(weekday), ...luck }),
      ),
    ),
  );

  const luckyHour = legendary(
    luckiest(
      groupLuck(hours, (hour) => hour.hour.slice(11, 13)).map(
        ([hour, luck]) => ({ hour: Number(hour), ...luck }),
      ),
    ),
  );

  return {
    total: sumBy(hours, (hour) => hour.loots),
    unique: sumBy(hours, (hour) => hour.unique),
    heroic: sumBy(hours, (hour) => hour.heroic),
    bestDay: luckiest(
      groupLuck(hours, day).map(([date, luck]) => ({ date, ...luck })),
    ),
    bestMonth: luckiest(
      groupLuck(hours, (hour) => hour.hour.slice(5, 7)).map(
        ([month, luck]) => ({ month: Number(month), ...luck }),
      ),
    ),
    luckyWeekday: luckyWeekday && {
      weekday: luckyWeekday.weekday,
      legends: luckyWeekday.legends,
    },
    luckyHour: luckyHour && {
      hour: luckyHour.hour,
      legends: luckyHour.legends,
    },
  };
};

const toLegendDrop = (legend: LegendRow) => ({
  itemName: legend.itemName,
  itemIcon: legend.itemIcon,
  npcName: legend.npcName,
  world: legend.world,
  droppedAt: legend.droppedAt,
});

export const mostCommon = <T>(rows: readonly T[], key: (row: T) => string) =>
  Object.values(groupBy(rows, key))
    .toSorted((left, right) => right.length - left.length)
    .at(0);

export const summarizeLegends = (
  rows: readonly LegendRow[],
  ownAccountIds: ReadonlySet<number>,
) => {
  const legends = rows.toSorted(
    (left, right) => Date.parse(left.droppedAt) - Date.parse(right.droppedAt),
  );

  const gaps = legends.slice(1).flatMap((second, index) => {
    const first = legends[index];

    return first
      ? [
          {
            first,
            second,
            ms: Date.parse(second.droppedAt) - Date.parse(first.droppedAt),
          },
        ]
      : [];
  });

  const shortest = gaps.toSorted((left, right) => left.ms - right.ms).at(0);
  const longest = gaps.toSorted((left, right) => right.ms - left.ms).at(0);

  const takenByOthers = legends.filter(
    (legend) =>
      legend.ownerAccountId !== null &&
      !ownAccountIds.has(legend.ownerAccountId),
  );

  const luckyNpc = mostCommon(
    legends.filter((legend) => legend.npcName !== null),
    (legend) => `${legend.world}:${legend.npcName}`,
  );

  const luckyMap = mostCommon(legends, (legend) => legend.location);

  const topTaker = mostCommon(takenByOthers, (legend) =>
    String(legend.ownerAccountId),
  );

  const [first] = legends;
  const last = legends.at(-1);
  const takerName = topTaker?.at(-1)?.ownerName;

  return {
    legends: legends.length,
    firstLegend: first ? toLegendDrop(first) : null,
    lastLegend: last ? toLegendDrop(last) : null,
    doubleHit: shortest
      ? {
          seconds: Math.round(shortest.ms / 1000),
          first: toLegendDrop(shortest.first),
          second: toLegendDrop(shortest.second),
        }
      : null,
    longestDrought:
      longest && longest.ms >= DAY_MS
        ? {
            days: Math.floor(longest.ms / DAY_MS),
            from: toStatsDate(longest.first.droppedAt),
            to: toStatsDate(longest.second.droppedAt),
          }
        : null,
    luckyNpc: luckyNpc?.[0]
      ? {
          name: luckyNpc[0].npcName ?? "",
          icon: luckyNpc[0].npcIcon,
          world: luckyNpc[0].world,
          legends: luckyNpc.length,
        }
      : null,
    luckyMap: luckyMap?.[0]
      ? { name: luckyMap[0].location, legends: luckyMap.length }
      : null,
    legendsCaught: legends.filter((legend) =>
      legend.ownerAccountId === null
        ? legend.solo
        : ownAccountIds.has(legend.ownerAccountId),
    ).length,
    legendsToOthers: takenByOthers.length,
    topTaker:
      topTaker && takerName
        ? { name: takerName, legends: topTaker.length }
        : null,
  } satisfies Partial<UserWrappedResponse["loots"]>;
};

export const killsByMonth = (
  days: readonly { readonly date: string; readonly kills: number }[],
) =>
  Array.from({ length: 12 }, (_, index) => ({
    month: index + 1,
    kills: sumBy(
      days.filter((day) => Number(day.date.slice(5, 7)) === index + 1),
      (day) => day.kills,
    ),
  }));

const longestRun = (values: readonly number[], step: number) => {
  let longest = 0;
  let current = 0;
  let previous: number | undefined;

  for (const value of values) {
    current =
      previous !== undefined && value - previous === step ? current + 1 : 1;
    longest = Math.max(longest, current);
    previous = value;
  }

  return longest;
};

export const summarizeKillHours = (rows: readonly KillHour[]) => {
  const hours = rows
    .filter((row) => row.kills > 0)
    .toSorted((left, right) => left.start.getTime() - right.start.getTime());

  const byDate = Object.entries(
    groupBy(hours, (hour) => toStatsDate(hour.start)),
  ).map(([date, day]) => ({ date, kills: sumBy(day, (hour) => hour.kills) }));

  const recordHour = hours
    .toSorted((left, right) => right.kills - left.kills)
    .at(0);

  return {
    trackedSince: hours[0]?.start.toISOString() ?? null,
    total: sumBy(hours, (hour) => hour.kills),
    months: killsByMonth(byDate),
    recordDay:
      byDate.toSorted((left, right) => right.kills - left.kills).at(0) ?? null,
    recordHour: recordHour
      ? { start: recordHour.start.toISOString(), kills: recordHour.kills }
      : null,
    longestMarathonHours: longestRun(
      hours.map((hour) => hour.start.getTime()),
      HOUR_MS,
    ),
    longestDayStreak: longestRun(
      byDate
        .map((day) => Date.parse(`${day.date}T00:00:00Z`))
        .toSorted((left, right) => left - right),
      DAY_MS,
    ),
  } satisfies Partial<UserWrappedResponse["kills"]>;
};

export const summarizeKillNpcs = (
  npcs: readonly KillNpc[],
  legends: readonly Pick<LegendRow, "world" | "npcName">[],
) => {
  const rewarded = new Set(
    legends.map((legend) => `${legend.world}:${legend.npcName}`),
  );

  const unluckiest = npcs
    .filter((npc) => !rewarded.has(`${npc.world}:${npc.name}`))
    .toSorted((left, right) => right.kills - left.kills)
    .at(0);

  return {
    byType: Object.values(groupBy(npcs, (npc) => npc.type))
      .flatMap((group) =>
        group[0]
          ? [{ type: group[0].type, kills: sumBy(group, (npc) => npc.kills) }]
          : [],
      )
      .toSorted((left, right) => right.kills - left.kills),
    distinctNpcs: new Set(npcs.map((npc) => npc.name)).size,
    unluckiestNpc: unluckiest
      ? {
          name: unluckiest.name,
          icon: unluckiest.icon,
          world: unluckiest.world,
          kills: unluckiest.kills,
        }
      : null,
  } satisfies Partial<UserWrappedResponse["kills"]>;
};

export const summarizeTeammates = (
  teammates: readonly TeammateRow[],
): UserWrappedResponse["people"] => {
  const byLoots = teammates.toSorted(
    (left, right) =>
      right.loots - left.loots || comparePolish(left.name, right.name),
  );

  return {
    distinct: teammates.length,
    crew: byLoots.slice(0, CREW_SIZE),
    bestDuo:
      byLoots
        .filter((teammate) => teammate.legends > 0)
        .toSorted((left, right) => right.legends - left.legends)
        .at(0) ?? null,
  };
};
