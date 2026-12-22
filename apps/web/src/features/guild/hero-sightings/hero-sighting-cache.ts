import type { QueryClient } from "@tanstack/react-query";
import {
  getGetHeroSightingHistoryQueryKey,
  getGetHeroSightingsQueryKey,
  type HeroSightingResponseDto,
} from "@lootlog/client/main";
import {
  getHeroSightingKey,
  upsertNewestHeroSighting,
} from "@lootlog/domain/hero-sightings";
import { Option, Schema } from "effect";
import { upsertGuildRecord } from "@/lib/guild-record-cache";

const decodeHistoryParameters = Schema.decodeUnknownOption(
  Schema.Struct({ world: Schema.String, hero: Schema.String }),
);

const getHeroSightingPaths = (organizationIds: readonly string[]) => ({
  board: organizationIds.map(
    (guildId) => getGetHeroSightingsQueryKey({ guildId })[0],
  ),
  history: organizationIds.map(
    (guildId) => getGetHeroSightingHistoryQueryKey({ guildId })[0],
  ),
});

export const writeHeroSightingToCache = (
  queryClient: QueryClient,
  organizationIds: readonly string[],
  sighting: HeroSightingResponseDto,
) => {
  const paths = getHeroSightingPaths(organizationIds);

  upsertGuildRecord(
    queryClient,
    paths.board,
    sighting,
    upsertNewestHeroSighting,
  );

  void queryClient.invalidateQueries({
    predicate: (query) => {
      const parameters = Option.getOrUndefined(
        decodeHistoryParameters(query.queryKey[1]),
      );

      return (
        paths.history.some((path) => path === query.queryKey[0]) &&
        parameters?.world === sighting.world &&
        getHeroSightingKey(parameters.hero) === sighting.hero.key
      );
    },
  });
};

const isHeroSightingPath = Schema.is(
  Schema.String.check(
    Schema.isPattern(/^\/guilds\/[^/]+\/hero-sightings(?:\/history)?$/),
  ),
);

export const heroSightingQueries = (organizationIds?: readonly string[]) => {
  const paths = organizationIds && getHeroSightingPaths(organizationIds);

  return {
    predicate: (query: { queryKey: readonly unknown[] }) =>
      isHeroSightingPath(query.queryKey[0]) &&
      (!paths ||
        [...paths.board, ...paths.history].some(
          (path) => path === query.queryKey[0],
        )),
  };
};
