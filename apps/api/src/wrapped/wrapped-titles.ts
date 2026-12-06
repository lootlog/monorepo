import { makeJsonCodec } from "@lootlog/database/redis-cache-fill";
import { and, desc, eq, inArray, isNotNull } from "drizzle-orm";
import { Effect, Option, Schema } from "effect";
import {
  WrappedTitle,
  WrappedTitlesResponse,
} from "#src/contracts/loots/wrapped-schemas";
import type { ApiDatabase } from "#src/database/drizzle/database";
import {
  userMargonemAccountTable,
  userWrappedTable,
} from "#src/database/drizzle/user.schema";
import type { RedisService } from "#src/redis/redis.service";
import { WRAPPED_TITLES_CACHE_SCOPE } from "#src/shared/cache";
import { currentMargonemAccountPlayers } from "#src/users/margonem-accounts";

export const decodeWrappedTitle = Schema.decodeUnknownOption(WrappedTitle);

const codec = makeJsonCodec(WrappedTitlesResponse);

export const makeWrappedTitles = (
  database: typeof ApiDatabase.Service,
  redis: Pick<RedisService, "getOrSetJson" | "invalidateScopes">,
) => {
  const shown = and(
    eq(userWrappedTable.titleShownInGame, true),
    isNotNull(userWrappedTable.title),
  );

  const load = Effect.gen(function* () {
    const titles = database
      .selectDistinctOn([userWrappedTable.userId], {
        userId: userWrappedTable.userId,
        title: userWrappedTable.title,
      })
      .from(userWrappedTable)
      .where(shown)
      .orderBy(userWrappedTable.userId, desc(userWrappedTable.year))
      .as("shownWrappedTitles");

    const players = currentMargonemAccountPlayers(
      database,
      inArray(
        userMargonemAccountTable.accountId,
        database
          .select({ accountId: userMargonemAccountTable.accountId })
          .from(userMargonemAccountTable)
          .where(
            inArray(
              userMargonemAccountTable.userId,
              database
                .select({ userId: userWrappedTable.userId })
                .from(userWrappedTable)
                .where(shown),
            ),
          ),
      ),
    );

    const rows = yield* database
      .select({
        gameVersion: players.gameVersion,
        gameAccountId: players.accountId,
        title: titles.title,
      })
      .from(players)
      .innerJoin(titles, eq(titles.userId, players.userId));

    const response: WrappedTitlesResponse = {
      titles: rows.flatMap(({ gameVersion, gameAccountId, title }) =>
        Option.match(decodeWrappedTitle(title), {
          onNone: () => [],
          onSome: (known) => [{ gameVersion, gameAccountId, title: known }],
        }),
      ),
    };

    return response;
  });

  return {
    list: redis.getOrSetJson({
      key: WRAPPED_TITLES_CACHE_SCOPE,
      scopes: [WRAPPED_TITLES_CACHE_SCOPE],
      factory: load,
      ttlSeconds: 30,
      codec,
    }),
    invalidate: redis
      .invalidateScopes(WRAPPED_TITLES_CACHE_SCOPE)
      .pipe(
        Effect.catch((error) =>
          Effect.logWarning("Failed to invalidate the Wrapped titles", error),
        ),
      ),
  };
};

export type WrappedTitles = ReturnType<typeof makeWrappedTitles>;
