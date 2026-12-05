import { countBy, groupBy, maxBy, sumBy } from "es-toolkit";
import type { GameVersion } from "@lootlog/schema/game-version";
import { NpcTypeEnum } from "@lootlog/schema/npc-type";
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
  readonly lootId: number;
  readonly droppedAt: string;
  readonly world: string;
  readonly location: string;
  readonly itemId: number;
  readonly itemLanguage: GameVersion;
  readonly itemName: string;
  readonly itemIcon: string;
  readonly npcName: string | null;
  readonly npcIcon: string | null;
  readonly npcType: NpcTypeEnum | null;
  readonly ownerAccountId: number | null;
  readonly ownerCharacterId: number | null;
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

export type OwnCharacterRow = {
  readonly characterId: number;
  readonly name: string;
  readonly icon: string | null;
  readonly world: string;
  readonly loots: number;
};

export type LootWorldRow = {
  readonly world: string;
  readonly loots: number;
  readonly legends: number;
};

const ROSTER_CHARACTERS = 10;

const FORGOTTEN_AMONG_CHARACTERS = 4;

export const summarizeRoster = (
  characters: readonly OwnCharacterRow[],
  worlds: readonly LootWorldRow[],
  caught: readonly LegendRow[],
) => {
  const played = characters.toSorted((left, right) => right.loots - left.loots);
  const leastPlayed = played.at(-1);

  const caughtBy = countBy(
    caught.filter((legend) => legend.ownerCharacterId !== null),
    (legend) => `${legend.world}:${legend.ownerCharacterId}`,
  );

  return {
    characterCount: played.length,
    characters: played
      .slice(0, ROSTER_CHARACTERS)
      .map(({ characterId, ...character }) => ({
        ...character,
        legendsCaught: caughtBy[`${character.world}:${characterId}`] ?? 0,
      })),
    forgotten:
      leastPlayed && played.length >= FORGOTTEN_AMONG_CHARACTERS
        ? {
            name: leastPlayed.name,
            icon: leastPlayed.icon,
            world: leastPlayed.world,
            loots: leastPlayed.loots,
          }
        : null,
    worlds: worlds.toSorted((left, right) => right.loots - left.loots),
  };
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

const mostCommon = <T>(rows: readonly T[], key: (row: T) => string) =>
  Object.values(groupBy(rows, key))
    .toSorted((left, right) => right.length - left.length)
    .at(0);

export type LegendDrops = readonly {
  readonly name: string;
  readonly drops: number;
}[];

export type LegendDropsEverywhere = {
  readonly npcs: LegendDrops;
  readonly maps: LegendDrops;
};

const NO_LEGEND_DROPS_EVERYWHERE: LegendDropsEverywhere = {
  npcs: [],
  maps: [],
};

const LUCKY_LEGENDS_MIN = 3;

const LUCKY_LEGENDS_MIN_SHARE = 0.03;

const mostAboveEverywhere = <T>(
  rows: readonly T[],
  key: (row: T) => string,
  name: (row: T) => string,
  everywhere: LegendDrops,
) => {
  const groups = Object.values(groupBy(rows, key)).toSorted(
    (left, right) => right.length - left.length,
  );

  const dropsByName = new Map(
    everywhere.map((entry) => [entry.name, entry.drops]),
  );

  const timesTheUsualShare = (group: readonly T[]) => {
    const [row] = group;
    const drops = row ? (dropsByName.get(name(row)) ?? 0) : 0;

    return group.length / Math.max(drops, group.length);
  };

  const enough = Math.max(
    LUCKY_LEGENDS_MIN,
    rows.length * LUCKY_LEGENDS_MIN_SHARE,
  );

  return (
    (everywhere.length
      ? maxBy(
          groups.filter((group) => group.length >= enough),
          timesTheUsualShare,
        )
      : undefined) ?? groups.at(0)
  );
};

export type LootPresenceRow = {
  lootId: number;
  accountId: number;
  submitted: boolean;
};

const OWN_ACCOUNT_SUBMITTED_SHARE = 0.5;

export const summarizeLootPresence = (rows: readonly LootPresenceRow[]) => {
  const accounts = Object.entries(
    groupBy(rows, ({ accountId }) => accountId),
  ).map(([accountId, loots]) => ({
    accountId: Number(accountId),
    loots: loots.length,
    submitted: loots.filter(({ submitted }) => submitted).length,
  }));

  const played = accounts
    .filter(({ submitted }) => submitted > 0)
    .toSorted((left, right) => right.submitted - left.submitted);

  const owned = played.filter(
    ({ loots, submitted }) => submitted / loots > OWN_ACCOUNT_SUBMITTED_SHARE,
  );

  const ownAccountIds = (owned.length ? owned : played.slice(0, 1)).map(
    ({ accountId }) => accountId,
  );

  return {
    lootIds: [
      ...new Set(
        rows.flatMap(({ lootId, submitted }) => (submitted ? [lootId] : [])),
      ),
    ],
    ownAccountIds,
    ownCharacterLootIds: [
      ...new Set(
        rows.flatMap(({ lootId, accountId }) =>
          ownAccountIds.includes(accountId) ? [lootId] : [],
        ),
      ),
    ],
  };
};

export const caughtLegends = <T extends LegendRow>(
  legends: readonly T[],
  ownAccountIds: ReadonlySet<number>,
) =>
  legends.filter((legend) =>
    legend.ownerAccountId === null
      ? legend.solo
      : ownAccountIds.has(legend.ownerAccountId),
  );

export const couldBeTaken = (legend: LegendRow) =>
  legend.npcType !== NpcTypeEnum.COLOSSUS;

export const summarizeLegends = (
  rows: readonly LegendRow[],
  ownAccountIds: ReadonlySet<number>,
  everywhere: LegendDropsEverywhere = NO_LEGEND_DROPS_EVERYWHERE,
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

  const richestFight = maxBy(
    Object.values(groupBy(legends, (legend) => legend.lootId)),
    (fight) => fight.length,
  );

  const longest = gaps.toSorted((left, right) => right.ms - left.ms).at(0);

  const takenByOthers = legends.filter(
    (legend) =>
      couldBeTaken(legend) &&
      legend.ownerAccountId !== null &&
      !ownAccountIds.has(legend.ownerAccountId),
  );

  const luckyNpc = mostAboveEverywhere(
    legends.filter((legend) => legend.npcName !== null),
    (legend) => `${legend.world}:${legend.npcName}`,
    (legend) => legend.npcName ?? "",
    everywhere.npcs,
  );

  const luckyMap = mostAboveEverywhere(
    legends,
    (legend) => legend.location,
    (legend) => legend.location,
    everywhere.maps,
  );

  const topTaker = mostCommon(
    takenByOthers,
    (legend) => `${legend.world}:${legend.ownerCharacterId}`,
  );

  const [first] = legends;
  const last = legends.at(-1);

  const takerName = topTaker?.at(-1)?.ownerName;

  return {
    legends: legends.length,
    firstLegend: first ? toLegendDrop(first) : null,
    lastLegend: last ? toLegendDrop(last) : null,
    richestFight:
      richestFight?.[0] && richestFight.length >= 2
        ? {
            legends: richestFight.length,
            npcName: richestFight[0].npcName,
            npcIcon: richestFight[0].npcIcon,
            droppedAt: richestFight[0].droppedAt,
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
    legendsCaught: caughtLegends(legends, ownAccountIds).length,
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

const TOP_NPCS = 5;

const LEGEND_SOURCE_DROPS = 5;

export type LegendNpcDrops = {
  readonly name: string;
  readonly drops: number;
};

export const summarizeKillNpcs = (
  npcs: readonly KillNpc[],
  legends: readonly Pick<LegendRow, "npcName">[],
  legendNpcs: readonly LegendNpcDrops[],
) => {
  const rewarded = new Set(legends.map((legend) => legend.npcName));

  const lootlogLegends = new Map(
    legendNpcs.map((entry) => [entry.name, entry.drops]),
  );

  const byKills = npcs.toSorted((left, right) => right.kills - left.kills);

  const unluckiest = byKills.find(
    (npc) =>
      npc.type !== NpcTypeEnum.ELITE3 &&
      !rewarded.has(npc.name) &&
      (lootlogLegends.get(npc.name) ?? 0) >= LEGEND_SOURCE_DROPS,
  );

  return {
    byType: Object.values(groupBy(npcs, (npc) => npc.type))
      .flatMap((group) =>
        group[0]
          ? [{ type: group[0].type, kills: sumBy(group, (npc) => npc.kills) }]
          : [],
      )
      .toSorted((left, right) => right.kills - left.kills),
    distinctNpcs: new Set(npcs.map((npc) => npc.name)).size,
    topNpcs: byKills.slice(0, TOP_NPCS),
    unluckiestNpc: unluckiest
      ? {
          name: unluckiest.name,
          icon: unluckiest.icon,
          world: unluckiest.world,
          kills: unluckiest.kills,
          lootlogLegends: lootlogLegends.get(unluckiest.name) ?? 0,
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
