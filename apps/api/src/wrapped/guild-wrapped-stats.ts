import { maxBy, sumBy } from "es-toolkit";
import type { GuildWrappedPayload } from "#src/contracts/loots/wrapped-schemas";
import {
  couldBeTaken,
  killsByMonth,
  type LegendRow,
} from "./user-wrapped-stats.js";

const MIN_RANKED_ORGANIZATIONS = 10;

const MIN_LEGENDS_FOR_BAD_LUCK = 10;

export type PartyRow = {
  readonly lootId: number;
  readonly accountId: number;
  readonly world: string;
  readonly characterId: number;
  readonly name: string;
};

export type MemberKills = {
  readonly name: string;
  readonly kills: number;
  readonly nightKills: number;
};

const top = <T>(rows: readonly T[], score: (row: T) => number) => {
  const best = maxBy(rows, score);

  return best !== undefined && score(best) > 0 ? best : undefined;
};

const characterKey = (world: string, characterId: number) =>
  `${world}:${characterId}`;

const characterOf = (row: PartyRow) => characterKey(row.world, row.characterId);

const legendOwner = (legend: LegendRow, party: ReadonlySet<string>) => {
  if (legend.ownerCharacterId !== null) {
    return characterKey(legend.world, legend.ownerCharacterId);
  }

  const [soloFighter] = party;

  return legend.solo ? (soloFighter ?? null) : null;
};

const mostFrequentPair = (parties: Set<string>[]) => {
  const pairs = new Map<
    string,
    { first: string; second: string; legends: number }
  >();

  for (const party of parties) {
    const members = [...party].sort();

    for (const [index, first] of members.entries()) {
      for (const second of members.slice(index + 1)) {
        const key = `${first}|${second}`;
        const pair = pairs.get(key);

        if (pair) pair.legends++;
        else pairs.set(key, { first, second, legends: 1 });
      }
    }
  }

  return maxBy([...pairs.values()], (entry) => entry.legends);
};

export const summarizeLegendAwards = (
  legends: readonly LegendRow[],
  parties: readonly PartyRow[],
): Pick<
  GuildWrappedPayload["awards"],
  "luckiest" | "unluckiest" | "bestDuo"
> => {
  const partyOf: Record<number, Set<string>> = {};

  const byCharacter = new Map<
    string,
    { name: string; caught: number; missed: number }
  >();

  for (const row of parties) {
    const key = characterOf(row);
    byCharacter.set(key, { name: row.name, caught: 0, missed: 0 });
    (partyOf[row.lootId] ??= new Set()).add(key);
  }

  for (const legend of legends) {
    const party = partyOf[legend.lootId];

    if (!party) continue;

    const owner = legendOwner(legend, party);

    if (owner === null) continue;

    for (const character of party) {
      const account = byCharacter.get(character);

      if (!account) continue;

      if (character === owner) account.caught++;
      else if (couldBeTaken(legend)) account.missed++;
    }
  }

  const accounts = [...byCharacter.values()];
  const luckiest = top(accounts, (account) => account.caught);

  const catchRate = (account: (typeof accounts)[number]) =>
    account.caught / (account.caught + account.missed);

  const unluckiest = accounts
    .filter((account) => account.missed >= MIN_LEGENDS_FOR_BAD_LUCK)
    .toSorted(
      (left, right) =>
        catchRate(left) - catchRate(right) || right.missed - left.missed,
    )
    .at(0);

  const pair = mostFrequentPair(Object.values(partyOf));

  return {
    luckiest: luckiest
      ? { name: luckiest.name, legends: luckiest.caught }
      : null,
    unluckiest: unluckiest
      ? {
          name: unluckiest.name,
          missed: unluckiest.missed,
          caught: unluckiest.caught,
        }
      : null,
    bestDuo:
      pair && pair.legends > 1
        ? {
            names: [
              byCharacter.get(pair.first)?.name ?? "",
              byCharacter.get(pair.second)?.name ?? "",
            ],
            legends: pair.legends,
          }
        : null,
  };
};

export const summarizeMemberAwards = (
  members: readonly MemberKills[],
): Pick<GuildWrappedPayload["awards"], "hardestWorker" | "nightOwl"> => {
  const worker = top(members, (member) => member.kills);
  const owl = top(members, (member) => member.nightKills);

  return {
    hardestWorker: worker ? { name: worker.name, kills: worker.kills } : null,
    nightOwl: owl ? { name: owl.name, kills: owl.nightKills } : null,
  };
};

export const summarizeGuildKillDays = (
  days: readonly {
    readonly date: string;
    readonly kills: number;
    readonly firstHour: Date | null;
  }[],
) => {
  const firstHours = days.flatMap((day) =>
    day.firstHour ? [day.firstHour.getTime()] : [],
  );

  const recordDay = top(days, (day) => day.kills);

  return {
    trackedSince: firstHours.length
      ? new Date(Math.min(...firstHours)).toISOString()
      : null,
    total: sumBy(days, (day) => day.kills),
    months: killsByMonth(days),
    recordDay: recordDay
      ? { date: recordDay.date, kills: recordDay.kills }
      : null,
  };
};

export const rankOrganization = (
  counts: readonly { readonly guildId: string; readonly loots: number }[],
  guildId: string,
): GuildWrappedPayload["standing"] => {
  const own = counts.find((entry) => entry.guildId === guildId);

  if (!own || counts.length < MIN_RANKED_ORGANIZATIONS) return null;

  const rank = counts.filter((entry) => entry.loots > own.loots).length + 1;

  return {
    percentile: Math.max(1, Math.ceil((rank / counts.length) * 100)),
    organizations: counts.length,
  };
};
