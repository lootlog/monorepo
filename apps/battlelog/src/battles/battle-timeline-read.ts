import { makeJsonCodec } from "@lootlog/database/redis-cache-fill";
import {
  ApplicationError,
  ResourceNotFoundError,
} from "@lootlog/protocol/http/errors";
import { withAdapterSpan } from "@lootlog/instrumentation/operation";
import { ContextLogger } from "@lootlog/instrumentation";
import type { RedisStore } from "#src/infrastructure/redis-store";
import { Effect, Option } from "effect";
import type { BattleCatalog } from "#src/battles/catalog/battle-catalog";
import { BattleResponseSchemas } from "#src/battles/catalog/battle-response";
import type { DrizzleDatabase } from "#src/database/database";
import type { Battle } from "#src/database/schema";
import { decodeBattleEvents } from "#src/battles/battle-timeline";
import type { BattleObjectStorage } from "#src/infrastructure/battle-object-storage";
import {
  parseBattleMoves,
  type BattleWarriorSnapshot,
} from "@lootlog/battle-processor/battle-log";
import {
  BattleProcessor,
  type BattleAnalysis,
} from "@lootlog/battle-processor/battle-processor";
import {
  decodeRawBattleDataJson,
  type BattleWithRelations,
  type RawBattleData,
} from "#src/battles/battle-service";

type BattleTimelineReadDatabase = {
  query: {
    battles: Pick<DrizzleDatabase["query"]["battles"], "findFirst">;
    battleLegacyIds: Pick<
      DrizzleDatabase["query"]["battleLegacyIds"],
      "findFirst"
    >;
    battleTimelines: Pick<
      DrizzleDatabase["query"]["battleTimelines"],
      "findFirst"
    >;
  };
};

const BattleTimelineCodec = makeJsonCodec(BattleResponseSchemas.timeline);

const BATTLE_TIMELINE_CACHE_TTL_SECONDS = 300;

const BATTLE_TIMELINE_MAX_CACHE_BYTES = 1024 * 1024;

type RawBattleSource = Pick<
  Battle,
  "id" | "userId" | "accountId" | "characterId" | "world" | "createdAt"
>;

const rawBattleSourceColumns = {
  id: true,
  userId: true,
  accountId: true,
  characterId: true,
  world: true,
  createdAt: true,
} as const;

type SourceEvents = NonNullable<RawBattleData["rawData"]["sourceEvents"]>;

type StoredBattleEvents =
  | { readonly sourceEvents: SourceEvents }
  | { readonly parsedEvents: RawBattleData["rawData"]["events"] };

const createTimelineMatchmakingSnapshot = (
  battle: BattleWithRelations,
): BattleAnalysis["matchmaking"] => {
  if (!battle.matchmaking) {
    return undefined;
  }

  return {
    difficultyRank: battle.difficultyRank ?? 0,
    result: battle.result ?? 0,
    ratingDelta: battle.ratingDelta ?? 0,
    opponentLvl: battle.opponentLvl ?? 0,
    opponentOplvl: battle.opponentOplvl ?? 0,
    opponentRating: battle.opponentRating ?? 0,
    rating: battle.rating ?? 0,
    status: battle.status ?? 0,
    pointsGained: battle.pointsGained ?? undefined,
    placementCur: battle.placementCur ?? undefined,
    placementMax: battle.placementMax ?? undefined,
    dailyStageId: battle.dailyStageId ?? undefined,
    dailyPointsCur: battle.dailyPointsCur ?? undefined,
    dailyPointsMax: battle.dailyPointsMax ?? undefined,
    dailyPointsStep: battle.dailyPointsStep ?? undefined,
    dailyRewardsLast: battle.dailyRewardsLast ?? undefined,
    dailyRewardsCur: battle.dailyRewardsCur ?? undefined,
    dailyRewardsMax: battle.dailyRewardsMax ?? undefined,
  };
};

const createWarriorSnapshots = (
  battle: BattleWithRelations,
): Record<string, BattleWarriorSnapshot> =>
  Object.fromEntries(
    battle.warriors.map((warrior) => {
      const originalId = Number.parseInt(warrior.originalId, 10);

      return [
        warrior.originalId,
        {
          originalId: Number.isNaN(originalId) ? 0 : originalId,
          name: warrior.name,
          lvl: warrior.lvl,
          prof: warrior.prof,
          icon: warrior.icon,
          team: warrior.team,
        },
      ];
    }),
  );

export const makeBattleTimelineRead = (
  drizzle: BattleTimelineReadDatabase,
  legacyObjects: Option.Option<BattleObjectStorage>,
  redisService: Pick<RedisStore, "getJson" | "setJson">,
  catalog: Pick<
    BattleCatalog,
    "checkBattleAccess" | "getBattleFromDatabase" | "getPublicBattle"
  >,
) => {
  const logger = new ContextLogger("Battles");

  const timelineUnavailable = (battleId: string) =>
    new ResourceNotFoundError(
      `Timeline of battle ${battleId} is no longer available`,
    );

  const loadLegacyBattleEvents = (battle: RawBattleSource) =>
    Effect.gen(function* () {
      if (Option.isNone(legacyObjects))
        return yield* timelineUnavailable(battle.id);

      const legacy = yield* drizzle.query.battleLegacyIds
        .findFirst({
          where: { battleId: battle.id },
          columns: { legacyId: true },
        })
        .pipe(
          withAdapterSpan("Battles_getObjectId", "battlelog-infrastructure"),
        );

      const stored = yield* legacyObjects.value
        .getBattleData(legacy?.legacyId ?? battle.id, decodeRawBattleDataJson)
        .pipe(
          withAdapterSpan(
            "BattleObjectStorage_getBattleData",
            "battlelog-infrastructure",
          ),
        );

      if (!stored) return yield* timelineUnavailable(battle.id);

      return stored.rawData.sourceEvents?.length
        ? { sourceEvents: stored.rawData.sourceEvents }
        : { parsedEvents: stored.rawData.events };
    });

  const loadBattleEvents = (battle: RawBattleSource) =>
    drizzle.query.battleTimelines
      .findFirst({
        where: { battleId: battle.id, userId: battle.userId },
        columns: { events: true },
      })
      .pipe(
        withAdapterSpan("Battles_getTimeline", "battlelog-infrastructure"),
        Effect.flatMap((timeline) =>
          timeline
            ? Effect.succeed<StoredBattleEvents>({
                sourceEvents: decodeBattleEvents(timeline.events),
              })
            : loadLegacyBattleEvents(battle),
        ),
      );

  const loadRawBattleData = (battle: RawBattleSource) =>
    loadBattleEvents(battle).pipe(
      Effect.map((stored): RawBattleData => {
        const context = {
          accountId: battle.accountId,
          characterId: battle.characterId,
          world: battle.world,
        };

        if ("parsedEvents" in stored) {
          return {
            battleId: battle.id,
            timestamp: battle.createdAt.toISOString(),
            rawData: { ...context, events: stored.parsedEvents },
          };
        }

        const { sourceEvents } = stored;

        const battleground = sourceEvents.find((event) => event.f.battleground)
          ?.f.battleground;

        return {
          battleId: battle.id,
          timestamp: battle.createdAt.toISOString(),
          rawData: {
            ...context,
            ...(battleground && { battleground }),
            events: parseBattleMoves(sourceEvents),
            sourceEvents,
          },
        };
      }),
    );

  const buildTimelineResponse = (battle: BattleWithRelations) =>
    loadBattleEvents(battle).pipe(
      Effect.map((stored) => {
        const processor = new BattleProcessor();

        const context = {
          accountId: battle.accountId,
          characterId: battle.characterId,
          world: battle.world,
        };

        const analysis =
          "parsedEvents" in stored
            ? processor.processParsedBattle({
                ...context,
                events: stored.parsedEvents,
                warriors: createWarriorSnapshots(battle),
                duration: battle.duration,
                matchmaking: createTimelineMatchmakingSnapshot(battle),
              })
            : processor.processBattle({
                ...context,
                events: stored.sourceEvents,
              });

        return {
          battleId: battle.id,
          generatedAt: new Date().toISOString(),
          timeline: analysis.battleTimeline,
          warriors: battle.warriors,
        };
      }),
    );

  const getCachedTimelineResponse = (battle: BattleWithRelations) => {
    return Effect.gen(function* () {
      const cacheKey = `battle-timeline:v1:${battle.userId}:${battle.id}:${battle.updatedAt.getTime()}`;

      const cached = yield* redisService
        .getJson(cacheKey, BattleTimelineCodec)
        .pipe(
          withAdapterSpan(
            "Battles_getCachedTimeline",
            "battlelog-infrastructure",
          ),
          Effect.orElseSucceed(() => null),
        );

      if (cached) return cached;

      const response = yield* buildTimelineResponse(battle);

      if (
        Buffer.byteLength(JSON.stringify(response), "utf8") <=
        BATTLE_TIMELINE_MAX_CACHE_BYTES
      ) {
        yield* redisService
          .setJson(cacheKey, response, BATTLE_TIMELINE_CACHE_TTL_SECONDS)
          .pipe(
            withAdapterSpan(
              "Battles_cacheTimeline",
              "battlelog-infrastructure",
            ),
            Effect.ignore,
          );
      }

      return response;
    });
  };

  const getBattleRawData = (battleId: string, requestingUserId?: string) => {
    return Effect.gen(function* () {
      if (requestingUserId) {
        yield* catalog.checkBattleAccess(battleId, requestingUserId);
      }

      const battle = yield* drizzle.query.battles
        .findFirst({
          where: { id: battleId },
          columns: rawBattleSourceColumns,
        })
        .pipe(
          withAdapterSpan("Battles_getRawSource", "battlelog-infrastructure"),
        );

      if (!battle)
        return yield* new ResourceNotFoundError(
          `Battle with ID ${battleId} not found`,
        );

      return yield* loadRawBattleData(battle);
    }).pipe(
      Effect.tapError((error) =>
        Effect.sync(() => {
          if (error instanceof ApplicationError) return;

          logger.error(
            `Failed to retrieve raw data for battle ${battleId}:`,
            error,
          );
        }),
      ),
    );
  };

  const getPublicBattleRaw = (battleId: string) => {
    return Effect.gen(function* () {
      const battle = yield* drizzle.query.battles
        .findFirst({
          where: { id: battleId, public: true },
          columns: rawBattleSourceColumns,
        })
        .pipe(
          withAdapterSpan("Battles_getPublicRaw", "battlelog-infrastructure"),
        );

      if (!battle)
        return yield* new ResourceNotFoundError(
          `Public battle with ID ${battleId} not found`,
        );

      return yield* loadRawBattleData(battle);
    });
  };

  const getBattleTimeline = (battleId: string, requestingUserId?: string) => {
    return catalog
      .getBattleFromDatabase(battleId, requestingUserId)
      .pipe(Effect.flatMap(getCachedTimelineResponse));
  };

  const getPublicBattleTimeline = (battleId: string) => {
    return catalog
      .getPublicBattle(battleId)
      .pipe(Effect.flatMap(getCachedTimelineResponse));
  };

  return {
    getBattleRawData,
    getBattleTimeline,
    getPublicBattleRaw,
    getPublicBattleTimeline,
  };
};
