import { MARGONEM_TIME_ZONE } from "@lootlog/datetime";
import { ResourceNotFoundError } from "@lootlog/protocol/http/errors";
import {
  WRAPPED_TEST_WORLD,
  type WrappedOnline,
  type WrappedPvp,
  type WrappedYearRange,
} from "@lootlog/schema/wrapped";
import { DateTime, Effect } from "effect";
import { groupBy, sumBy } from "es-toolkit";
import type { UserWrappedPayload } from "#src/contracts/loots/wrapped-schemas";
import type { ApiDatabase } from "#src/database/drizzle/database";
import {
  buildUserLootPresenceQuery,
  runLootStatsQuery,
} from "#src/loots/query/loot-stats-query";
import {
  buildUserLootRecordCondition,
  loadUserLootScopes,
  userLootScopeAccess,
  type UserLootScope,
} from "#src/loots/query/user-loot-scopes";
import { inIntArray } from "#src/shared/sql-array";
import {
  buildWrappedPartiesQuery,
  buildOrganizationLegendLootIdsQuery,
} from "./guild-wrapped-query.js";
import type { PartyRow } from "./guild-wrapped-stats.js";
import {
  buildUserWrappedKillQueries,
  buildUserWrappedOwnCharactersQuery,
  buildUserWrappedTeammatesQuery,
  buildUserLootHoursQuery,
} from "./user-wrapped-query.js";
import {
  caughtLegends,
  summarizeKillHours,
  summarizeKillNpcs,
  summarizeLegends,
  summarizeLootHours,
  summarizeLootPresence,
  summarizeRoster,
  summarizeTeammates,
  type LegendRow,
} from "./user-wrapped-stats.js";
import { readWrappedLegends } from "./wrapped-legend-names.js";
import {
  NO_LEGEND_TOTALS,
  type WrappedLegendTotals,
} from "./wrapped-legend-totals.js";
import {
  buildOrganizationLegendRankingQuery,
  buildUserLootOrganizationQuery,
} from "./wrapped-legends-query.js";
import {
  describeRarestLegend,
  pickRarestLegends,
  rankByLegends,
  type RarestLegend,
} from "./wrapped-legends-stats.js";

export type WrappedCaller = {
  readonly discordId: string;
  readonly userId: string;
};

export const WRAPPED_SECTIONS = ["pvp", "online"] as const;

const ORGANIZATION_LEGEND_LEADERS = 5;

export type WrappedSectionName = (typeof WRAPPED_SECTIONS)[number];

export type WrappedSection<A> =
  | { readonly answered: true; readonly value: A | null }
  | { readonly answered: false };

export interface WrappedSections {
  readonly pvp: (
    userId: string,
    range: WrappedYearRange,
  ) => Effect.Effect<WrappedSection<WrappedPvp>>;
  readonly online: (
    userId: string,
    range: WrappedYearRange,
  ) => Effect.Effect<WrappedSection<WrappedOnline>>;
}

export interface SettledWrappedSections {
  pvp?: WrappedPvp | null;
  online?: WrappedOnline | null;
}

export interface ComputedUserWrapped {
  readonly payload: UserWrappedPayload;
  readonly unavailableSections: ReadonlyArray<WrappedSectionName>;
}

export const wrappedYearStart = (year: number) =>
  DateTime.makeZonedUnsafe(`${year}-01-01`, {
    timeZone: MARGONEM_TIME_ZONE,
    adjustForTimeZone: true,
  });

export const wrappedYearRange = (year: number): WrappedYearRange => ({
  start: DateTime.formatIso(wrappedYearStart(year)),
  end: DateTime.formatIso(wrappedYearStart(year + 1)),
});

export const hasWrappedYearStarted = (year: number, now: Date) =>
  now.getTime() >= DateTime.toEpochMillis(wrappedYearStart(year));

export const requireStartedWrappedYear = (year: number) =>
  Effect.flatMap(DateTime.nowAsDate, (now) =>
    hasWrappedYearStarted(year, now)
      ? Effect.void
      : Effect.fail(new ResourceNotFoundError("Wrapped not found")),
  );

const settled = <A>(value: A | null): WrappedSection<A> => ({
  answered: true,
  value,
});

export const makeUserWrappedCompute = (
  database: typeof ApiDatabase.Service,
  sections: WrappedSections,
  legendTotals: WrappedLegendTotals,
) => {
  const readRarestLegends = Effect.fnUntraced(function* (
    rarest: readonly RarestLegend[],
    ownAccountIds: ReadonlySet<number>,
  ) {
    const parties: readonly PartyRow[] = rarest.length
      ? yield* runLootStatsQuery(
          "wrapped.user-rarest-legend-parties",
          buildWrappedPartiesQuery(
            database,
            rarest.map(({ legend }) => legend.lootId),
          ),
        )
      : [];

    return rarest.map((entry) => {
      const party = parties.filter(
        (member) => member.lootId === entry.legend.lootId,
      );

      return {
        ...describeRarestLegend(entry, party),
        character:
          party.find((member) => ownAccountIds.has(member.accountId))?.name ??
          null,
      };
    });
  });

  const readOrganizationLegendRank = Effect.fnUntraced(function* (options: {
    scopes: ReadonlyArray<UserLootScope>;
    discordId: string;
    range: WrappedYearRange;
    lootIds: readonly number[];
    legends: readonly LegendRow[];
  }) {
    if (!options.legends.length) return null;

    const [most] = yield* runLootStatsQuery(
      "wrapped.user-loot-organization",
      buildUserLootOrganizationQuery(database, {
        lootIds: options.lootIds,
        visibleRecord: buildUserLootRecordCondition(
          options.scopes,
          options.discordId,
        ),
      }),
    );

    const scope = options.scopes.find(
      ({ guild }) => guild.id === most?.guildId,
    );

    if (!scope) return null;

    const rows = yield* runLootStatsQuery(
      "wrapped.user-organization-legend-loots",
      buildOrganizationLegendLootIdsQuery(database, {
        guildId: scope.guild.id,
        range: options.range,
        visibility: buildUserLootRecordCondition([scope], options.discordId),
      }),
    );

    const ids = rows.map((row) => row.lootId);
    const there = new Set(ids);

    const legends = options.legends.filter((legend) =>
      there.has(legend.lootId),
    ).length;

    if (!legends) return null;

    const leaders = yield* runLootStatsQuery(
      "wrapped.user-organization-legend-ranking",
      buildOrganizationLegendRankingQuery(database, {
        selected: (id) => inIntArray(id, ids),
        withoutUserId: options.discordId,
        legends,
        limit: ORGANIZATION_LEGEND_LEADERS,
      }),
    );

    return {
      organization: scope.guild.name,
      members: (leaders[0]?.members ?? 0) + 1,
      place: (leaders[0]?.ahead ?? 0) + 1,
      legends,
      leaders: leaders.map(({ name, legends }) => ({ name, legends })),
    };
  });

  const readLoots = Effect.fnUntraced(function* ({
    lootIds,
    ownAccountIds,
    ownCharacterLootIds,
  }: ReturnType<typeof summarizeLootPresence>) {
    const [hours, teammates, characters] = yield* Effect.all(
      [
        runLootStatsQuery(
          "wrapped.user-loot-hours",
          buildUserLootHoursQuery(database, lootIds),
        ),
        runLootStatsQuery(
          "wrapped.user-teammates",
          buildUserWrappedTeammatesQuery(database, {
            lootIds: ownCharacterLootIds,
            ownAccountIds,
          }),
        ),
        runLootStatsQuery(
          "wrapped.user-own-characters",
          buildUserWrappedOwnCharactersQuery(database, {
            lootIds,
            ownAccountIds,
          }),
        ),
      ] as const,
      { concurrency: "unbounded" },
    );

    const legendIds = hours.flatMap((hour) => hour.legendIds);

    const legends = legendIds.length
      ? yield* readWrappedLegends(database, (id) => inIntArray(id, legendIds))
      : [];

    const worlds = Object.entries(groupBy(hours, (hour) => hour.world)).map(
      ([world, rows]) => ({
        world,
        loots: sumBy(rows, (row) => row.loots),
        legends: sumBy(rows, (row) => row.legends),
      }),
    );

    return { hours, legends, teammates, characters, worlds };
  });

  return Effect.fn("wrapped.compute")(function* (
    caller: WrappedCaller,
    year: number,
    settledSections: SettledWrappedSections,
  ) {
    const { discordId } = caller;
    const scopes = yield* loadUserLootScopes(database, discordId);
    const range = wrappedYearRange(year);

    const presence = summarizeLootPresence(
      scopes.some((scope) => userLootScopeAccess(scope, discordId))
        ? yield* runLootStatsQuery(
            "wrapped.user-loots",
            buildUserLootPresenceQuery(database, {
              discordId,
              ...range,
              withoutWorld: WRAPPED_TEST_WORLD,
              visibleRecord: buildUserLootRecordCondition(scopes, discordId),
            }),
          )
        : [],
    );

    const killQueries = buildUserWrappedKillQueries(database, {
      discordId,
      range,
    });

    const [loots, killNpcs, killHours, killCharacters, pvp, online] =
      yield* Effect.all(
        [
          presence.lootIds.length
            ? readLoots(presence)
            : Effect.succeed({
                hours: [],
                legends: [],
                teammates: [],
                characters: [],
                worlds: [],
              }),
          runLootStatsQuery("wrapped.user-kill-npcs", killQueries.npcs),
          runLootStatsQuery("wrapped.user-kill-hours", killQueries.hours),
          runLootStatsQuery(
            "wrapped.user-kill-characters",
            killQueries.characters,
          ),
          settledSections.pvp === undefined
            ? sections.pvp(caller.userId, range)
            : Effect.succeed(settled(settledSections.pvp)),
          settledSections.online === undefined
            ? sections.online(caller.userId, range)
            : Effect.succeed(settled(settledSections.online)),
        ] as const,
        { concurrency: "unbounded" },
      );

    const { lootIds, ownAccountIds } = presence;
    const ownAccounts = new Set(ownAccountIds);

    const [totals, organizationLegendRank] = yield* Effect.all(
      [
        loots.legends.length || killNpcs.length
          ? legendTotals(year)
          : Effect.succeed(NO_LEGEND_TOTALS),
        readOrganizationLegendRank({
          scopes,
          discordId,
          range,
          lootIds,
          legends: loots.legends,
        }),
      ] as const,
      { concurrency: "unbounded" },
    );

    const legendSummary = summarizeLegends(loots.legends, ownAccounts, totals);

    const caught = caughtLegends(loots.legends, ownAccounts);

    const rarestLegends = yield* readRarestLegends(
      pickRarestLegends(caught, totals.items),
      ownAccounts,
    );

    const characterKills = killCharacters.toSorted(
      (left, right) => right.kills - left.kills,
    );

    const mainCharacter = characterKills.find(
      (character) => character.name !== null,
    );

    const roster = summarizeRoster(loots.characters, loots.worlds, caught);

    const [mainLooter] = roster.characters;

    const payload: UserWrappedPayload = {
      year,
      character: mainLooter
        ? {
            name: mainLooter.name,
            icon: mainLooter.icon,
            world: mainLooter.world,
          }
        : mainCharacter?.name
          ? {
              name: mainCharacter.name,
              icon: mainCharacter.icon,
              world: mainCharacter.world,
            }
          : null,
      loots: {
        ...summarizeLootHours(loots.hours),
        ...legendSummary,
        firstLegend: summarizeLegends(caught, ownAccounts).firstLegend,
        rarestLegends,
        legendRank: totals.players.length
          ? rankByLegends(totals.players, legendSummary.legends)
          : null,
        lootlogLegends: sumBy(totals.items, (entry) => entry.drops),
        organizationLegendRank,
      },
      roster,
      kills: {
        ...summarizeKillHours(killHours),
        ...summarizeKillNpcs(killNpcs, loots.legends, totals.npcs),
        characters: characterKills,
      },
      people: summarizeTeammates(loots.teammates),
      pvp: pvp.answered ? pvp.value : null,
      online: online.answered ? online.value : null,
    };

    const computed: ComputedUserWrapped = {
      payload,
      unavailableSections: WRAPPED_SECTIONS.filter(
        (section) => !{ pvp, online }[section].answered,
      ),
    };

    return computed;
  });
};

export type UserWrappedCompute = ReturnType<typeof makeUserWrappedCompute>;
