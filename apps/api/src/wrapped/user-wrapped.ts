import { MARGONEM_TIME_ZONE } from "@lootlog/datetime";
import { makeJsonCodec } from "@lootlog/database/redis-cache-fill";
import { stableJsonCacheKey } from "@lootlog/schema/stable-json";
import { eq } from "drizzle-orm";
import { DateTime, Effect } from "effect";
import { UserWrappedResponse } from "#src/contracts/loots/wrapped-schemas";
import type { ApiDatabase } from "#src/database/drizzle/database";
import { userCharactersLootlogSettingsTable } from "#src/database/drizzle/user.schema";
import { buildLootVisibilityCacheScope } from "#src/loots/loot-visibility-cache";
import {
  buildUserLootIdsQuery,
  runLootStatsQuery,
} from "#src/loots/query/loot-stats-query";
import {
  buildUserLootRecordCondition,
  loadUserLootScopes,
  userLootScopeAccess,
} from "#src/loots/query/user-loot-scopes";
import type { RedisService } from "#src/redis/redis.service";
import {
  buildUserWrappedKillQueries,
  buildUserWrappedLegendsQuery,
  buildUserWrappedLootHoursQuery,
  buildUserWrappedTeammatesQuery,
} from "./user-wrapped-query.js";
import {
  summarizeKillHours,
  summarizeKillNpcs,
  summarizeLegends,
  summarizeLootHours,
  summarizeTeammates,
} from "./user-wrapped-stats.js";

const USER_WRAPPED_CACHE_TTL_SECONDS = 3600;

const yearStart = (year: number) =>
  DateTime.formatIso(
    DateTime.makeZonedUnsafe(`${year}-01-01`, {
      timeZone: MARGONEM_TIME_ZONE,
      adjustForTimeZone: true,
    }),
  );

export const makeUserWrapped = (
  database: typeof ApiDatabase.Service,
  redis: Pick<RedisService, "getOrSetJson">,
) => {
  const readLoots = Effect.fnUntraced(function* (
    lootIds: readonly number[],
    ownAccountIds: readonly number[],
  ) {
    const [hours, legends] = yield* Effect.all(
      [
        runLootStatsQuery(
          "wrapped.user-loot-hours",
          buildUserWrappedLootHoursQuery(database, lootIds),
        ),
        runLootStatsQuery(
          "wrapped.user-legends",
          buildUserWrappedLegendsQuery(database, lootIds),
        ),
      ] as const,
      { concurrency: "unbounded" },
    );

    const teammates = yield* runLootStatsQuery(
      "wrapped.user-teammates",
      buildUserWrappedTeammatesQuery(database, {
        lootIds,
        legendLootIds: [...new Set(legends.map((legend) => legend.lootId))],
        ownAccountIds,
      }),
    );

    return { hours, legends, teammates };
  });

  return Effect.fn("wrapped.user")(function* (discordId: string, year: number) {
    const scopes = yield* loadUserLootScopes(database, discordId);

    const visibility = scopes.flatMap((scope) => {
      const access = userLootScopeAccess(scope, discordId);

      return access
        ? [
            {
              guildId: scope.guild.id,
              ...buildLootVisibilityCacheScope(access.permissions, scope.roles),
            },
          ]
        : [];
    });

    const compute = Effect.gen(function* () {
      const range = { start: yearStart(year), end: yearStart(year + 1) };

      const characters = yield* database
        .select({ accountId: userCharactersLootlogSettingsTable.accountId })
        .from(userCharactersLootlogSettingsTable)
        .where(eq(userCharactersLootlogSettingsTable.userId, discordId));

      const ownAccountIds = [
        ...new Set(
          characters
            .map((character) => Number(character.accountId))
            .filter(Number.isSafeInteger),
        ),
      ];

      const lootIds = visibility.length
        ? (yield* runLootStatsQuery(
            "wrapped.user-loots",
            buildUserLootIdsQuery(database, {
              discordId,
              ...range,
              visibleRecord: buildUserLootRecordCondition(scopes, discordId),
            }),
          )).map(({ lootId }) => lootId)
        : [];

      const killQueries = buildUserWrappedKillQueries(database, {
        discordId,
        ...range,
      });

      const [loots, killNpcs, killHours, killCharacters] = yield* Effect.all(
        [
          lootIds.length
            ? readLoots(lootIds, ownAccountIds)
            : Effect.succeed({ hours: [], legends: [], teammates: [] }),
          runLootStatsQuery("wrapped.user-kill-npcs", killQueries.npcs),
          runLootStatsQuery("wrapped.user-kill-hours", killQueries.hours),
          runLootStatsQuery(
            "wrapped.user-kill-characters",
            killQueries.characters,
          ),
        ] as const,
        { concurrency: "unbounded" },
      );

      const response: UserWrappedResponse = {
        year,
        loots: {
          ...summarizeLootHours(loots.hours),
          ...summarizeLegends(loots.legends, new Set(ownAccountIds)),
        },
        kills: {
          ...summarizeKillHours(killHours),
          ...summarizeKillNpcs(killNpcs, loots.legends),
          characters: killCharacters.toSorted(
            (left, right) => right.kills - left.kills,
          ),
        },
        people: summarizeTeammates(loots.teammates),
      };

      return response;
    });

    return yield* redis.getOrSetJson({
      key: `user-wrapped:v1:${discordId}:${year}:${stableJsonCacheKey(visibility)}`,
      codec: makeJsonCodec(UserWrappedResponse),
      factory: compute,
      ttlSeconds: USER_WRAPPED_CACHE_TTL_SECONDS,
      onError: (error) =>
        Effect.logWarning("User wrapped cache unavailable", error),
    });
  });
};
