import { groupBy, sumBy } from "es-toolkit";
import type { GuildWrappedPayload } from "#src/contracts/loots/wrapped-schemas";
import type { LegendRow } from "./user-wrapped-stats.js";

const MIN_RANKED_ORGANIZATIONS = 10;

const MIN_LEGENDS_FOR_BAD_LUCK = 10;

export type GuildLegendRow = LegendRow & { readonly lootId: number };

export type PartyRow = {
  readonly lootId: number;
  readonly accountId: number;
  readonly name: string;
};

export type MemberKills = {
  readonly name: string;
  readonly kills: number;
  readonly nightKills: number;
};

const top = <T>(rows: readonly T[], score: (row: T) => number) =>
  rows
    .filter((row) => score(row) > 0)
    .toSorted((left, right) => score(right) - score(left))
    .at(0);

export const summarizeLegendAwards = (
  legends: readonly GuildLegendRow[],
  parties: readonly PartyRow[],
): Pick<
  GuildWrappedPayload["awards"],
  "luckiest" | "unluckiest" | "bestDuo"
> => {
  const partyOf = groupBy(parties, (row) => row.lootId);

  const names = new Map(
    Object.values(groupBy(parties, (row) => row.accountId)).flatMap((rows) => {
      const [first] = rows;

      const [commonest] = Object.values(
        groupBy(rows, (row) => row.name),
      ).toSorted((left, right) => right.length - left.length);

      return first
        ? [[first.accountId, commonest?.[0]?.name ?? first.name] as const]
        : [];
    }),
  );

  const drops = legends.map((legend) => {
    const party = partyOf[legend.lootId] ?? [];

    return {
      party,
      owner:
        legend.ownerAccountId ??
        (legend.solo ? (party[0]?.accountId ?? null) : null),
    };
  });

  const accounts = [...names.keys()].map((accountId) => {
    const attended = drops.filter((drop) =>
      drop.party.some((member) => member.accountId === accountId),
    );

    return {
      name: names.get(accountId) ?? "",
      caught: attended.filter((drop) => drop.owner === accountId).length,
      missed: attended.filter(
        (drop) => drop.owner !== null && drop.owner !== accountId,
      ).length,
    };
  });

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

  const lootsOfPair = Object.values(
    groupBy(
      Object.values(partyOf).flatMap((party) => {
        const members = [
          ...new Set(party.map((member) => member.accountId)),
        ].toSorted((left, right) => left - right);

        return members.flatMap((first, index) =>
          members.slice(index + 1).map((second) => ({ first, second })),
        );
      }),
      (pair) => `${pair.first}:${pair.second}`,
    ),
  );

  const duo = top(lootsOfPair, (loots) => loots.length);
  const [pair] = duo ?? [];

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
      duo && pair && duo.length > 1
        ? {
            names: [names.get(pair.first) ?? "", names.get(pair.second) ?? ""],
            legends: duo.length,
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
    months: Array.from({ length: 12 }, (_, index) => ({
      month: index + 1,
      kills: sumBy(
        days.filter((day) => Number(day.date.slice(5, 7)) === index + 1),
        (day) => day.kills,
      ),
    })),
    recordDay: recordDay
      ? { date: recordDay.date, kills: recordDay.kills }
      : null,
  };
};

export const rankOrganization = (
  counts: readonly { readonly guildId: string; readonly loots: number }[],
  guildId: string,
  visibleLoots: number,
): GuildWrappedPayload["standing"] => {
  const own = counts.find((entry) => entry.guildId === guildId);

  if (
    !own ||
    visibleLoots < own.loots ||
    counts.length < MIN_RANKED_ORGANIZATIONS
  )
    return null;

  const rank = counts.filter((entry) => entry.loots > own.loots).length + 1;

  return {
    percentile: Math.max(1, Math.ceil((rank / counts.length) * 100)),
    organizations: counts.length,
  };
};
