import { BattlelogRpcGroup } from "@lootlog/rpc/battlelog";
import { RpcUnavailableError } from "@lootlog/rpc/errors";
import { serviceRpcServer } from "@lootlog/rpc/server";
import { Effect, Layer } from "effect";
import { BattlelogApplication } from "#src/battlelog-application";
import { BattlelogConfig } from "#src/config/env";

const rpcFail =
  (message: string) =>
  <A, E>(effect: Effect.Effect<A, E>) =>
    effect.pipe(
      Effect.tapCause((cause) => Effect.logWarning(message, cause)),
      Effect.catchCause(() =>
        Effect.fail(new RpcUnavailableError({ message })),
      ),
    );

const BattlelogRpcHandlers = BattlelogRpcGroup.toLayer(
  Effect.gen(function* () {
    const { operations, wrappedPvp } = yield* BattlelogApplication;

    return BattlelogRpcGroup.of({
      userWrappedPvp: (year) =>
        wrappedPvp(year).pipe(rpcFail("Wrapped PvP summary unavailable")),
      userAbyssSummary: ({ userId, characterId, world }) =>
        Effect.gen(function* () {
          const { characters } =
            yield* operations.battles.getUserCharacters(userId);

          const selected =
            characterId ??
            (world
              ? characters.find((character) => character.world === world)?.id
              : characters[0]?.id) ??
            null;

          if (!selected) {
            return {
              characters: [],
              selectedCharacterId: null,
              latestRating: null,
              latestBattleAt: null,
              seasons: [],
            };
          }

          const seasonsQuery = world
            ? { characterId: selected, world }
            : { characterId: selected };

          const [seasons, recentMatchmaking] = yield* Effect.all(
            [
              operations.battles.getAbyssSeasons(seasonsQuery, userId),
              operations.battles.getDashboardBattles(
                {
                  characterId: [selected],
                  world,
                  matchmaking: true,
                  size: 10,
                  sortOrder: "desc",
                  includeTotal: false,
                },
                userId,
              ),
            ],
            { concurrency: "unbounded" },
          );

          const latestWithRating = recentMatchmaking.battles.find(
            (battle) => battle.rating !== null,
          );

          return {
            characters: characters.map((character) => ({
              id: character.id,
              name: character.name,
              world: character.world,
            })),
            selectedCharacterId: selected,
            latestRating: latestWithRating?.rating ?? null,
            latestBattleAt: latestWithRating?.createdAt ?? null,
            seasons: seasons.map((season) => ({
              id: season.id,
              startedAt: season.startedAt,
              endedAt: season.endedAt,
              totalBattles: season.totalBattles,
              wins: season.wins,
              losses: season.losses,
              winRate: season.winRate,
              peakRating: season.peakRating,
              totalRatingDelta: season.totalRatingDelta,
            })),
          };
        }).pipe(rpcFail("Abyss summary unavailable")),
      userRecentBattles: ({ userId, characterId, world, matchmaking, size }) =>
        Effect.gen(function* () {
          const result = yield* operations.battles.getDashboardBattles(
            {
              characterId: characterId ? [characterId] : undefined,
              world,
              matchmaking,
              size: size ?? 10,
              sortOrder: "desc",
              includeTotal: false,
            },
            userId,
          );

          return {
            hasNext: result.pagination.hasNext,
            battles: result.battles.map((battle) => {
              const userWarrior = battle.warriors.find(
                (warrior) => warrior.originalId === battle.characterId,
              );

              const opponents = battle.warriors
                .filter((warrior) =>
                  userWarrior
                    ? warrior.team !== userWarrior.team
                    : warrior.originalId !== battle.characterId,
                )
                .map((warrior) => warrior.name);

              return {
                id: battle.id,
                createdAt: battle.createdAt,
                world: battle.world,
                type: battle.type,
                matchmaking: battle.matchmaking,
                unfinished: battle.unfinished,
                public: battle.public,
                won:
                  userWarrior !== undefined &&
                  battle.winningTeam > 0 &&
                  userWarrior.team === battle.winningTeam,
                honorPoints: battle.honorPoints,
                rating: battle.rating,
                ratingDelta: battle.ratingDelta,
                userName: userWarrior?.name ?? null,
                opponents,
              };
            }),
          };
        }).pipe(rpcFail("Recent battles unavailable")),
      userOpponentRecords: ({ userId, search, characterId, world, size }) =>
        Effect.gen(function* () {
          const [headToHead, ratingDeltas] = yield* Effect.all(
            [
              operations.battles.getHeadToHead(
                {
                  search,
                  characterId,
                  world,
                  size: size ?? 10,
                  sortBy: "totalBattles",
                  sortOrder: "desc",
                  includeTotal: false,
                },
                userId,
              ),
              operations.battles.getRatingDeltaByOpponent(
                {
                  characterId,
                  world,
                  size: 100,
                  sortBy: "totalBattles",
                  sortOrder: "desc",
                  includeTotal: false,
                },
                userId,
              ),
            ],
            { concurrency: "unbounded" },
          );

          const ratingByOpponent = new Map(
            ratingDeltas.map((entry) => [
              entry.opponentId,
              entry.totalRatingDelta,
            ]),
          );

          return {
            records: headToHead.records.map((record) => ({
              opponentId: record.opponentId,
              opponentName: record.opponentName,
              opponentLvl: record.opponentLvl,
              opponentProf: record.opponentProf,
              wins: record.wins,
              losses: record.losses,
              totalBattles: record.totalBattles,
              winRate: record.winRate,
              totalRatingDelta: ratingByOpponent.get(record.opponentId) ?? null,
              lastBattleDate: record.lastBattleDate,
              lastBattleResult: record.lastBattleResult,
            })),
          };
        }).pipe(rpcFail("Opponent records unavailable")),
    });
  }),
);

export const BattlelogRpcServer = Layer.unwrap(
  Effect.map(BattlelogConfig, ({ rpc }) =>
    serviceRpcServer({
      group: BattlelogRpcGroup,
      handlers: BattlelogRpcHandlers,
      callerTokens: rpc.callerTokens,
      port: rpc.port,
      spanPrefix: "battlelog.rpc",
    }),
  ),
).pipe(Layer.provide(BattlelogConfig.layer));
