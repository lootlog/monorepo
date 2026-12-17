import { apiKeyEndpointPolicyLayer } from "@lootlog/protocol/http/api-key-http";
import { BearerSecurityPassthrough } from "@lootlog/protocol/http/bearer-security";
import { readForwardAuthIdentity } from "@lootlog/schema/api-key-policy";
import { OperationError } from "@lootlog/instrumentation/operation";
import {
  serviceApiRoutes,
  serviceHttpServer,
} from "@lootlog/instrumentation/service";
import { Effect, Layer, Schema, SchemaIssue } from "effect";
import { HttpRouter, HttpServerRequest, HttpServerError } from "effect/http";
import { HttpApiBuilder } from "effect/http-api";
import { BattlelogApplication } from "#src/battlelog-application";
import type { BattlelogOperations } from "#src/battles/battlelog-operations";
import {
  CreateBattleSchema,
  type CreateBattleInput,
} from "#src/battles/submission/create-battle";
import type { BattleAnalyticsCriteria } from "#src/battles/analytics/query-battle-analytics";
import type {
  AbyssSeasonsQuery,
  BattleStatisticsQuery,
  PlayerVsPlayerQuery,
} from "#src/battles/analytics/query-battle-statistics";
import type { BattleListQuery } from "#src/battles/catalog/query-battles";
import {
  UpdateBattleSchema,
  type BattleUpdate,
} from "#src/battles/catalog/update-battle";
import {
  RecordWeaponKillsSchema,
  type RecordWeaponKillsInput,
} from "#src/battles/weapon-kills/weapon-kills";
import { BattlelogApi } from "../http-api/battlelog-api.js";
import type {
  GetBattleAnalyticsQuery,
  GetCombatProfileQuery,
  GetDashboardBattlesQuery,
  GetPlayerVsPlayerBattlesQuery,
} from "../http-api/contracts/battles/endpoints.schemas.js";
import {
  ApplicationError,
  AuthenticationRequiredError,
  applicationErrorHttpResponse,
} from "@lootlog/protocol/http/errors";
import {
  SchemaErrorResponseLive,
  requestValidationErrorResponse,
} from "@lootlog/protocol/http/schema-error-response";

export type { BattlelogOperations };

const currentUserId = Effect.fn("Battlelog.currentUserId")(function* () {
  const request = yield* HttpServerRequest.HttpServerRequest;
  const identity = readForwardAuthIdentity(request.headers);

  if (!identity) {
    return yield* new OperationError({
      operation: "Battlelog.currentUserId",
      cause: new AuthenticationRequiredError(),
    });
  }

  return identity.userId;
});

const answerFailure = (failure: OperationError) =>
  Schema.is(ApplicationError)(failure.cause)
    ? applicationErrorHttpResponse(failure.cause)
    : Effect.die(failure);

const respond = <A, R>(effect: Effect.Effect<A, OperationError, R>) =>
  Effect.catchTag(effect, "OperationError", answerFailure);

const invalidJsonBody = new Schema.SchemaError(
  new SchemaIssue.InvalidValue({ message: "Expected a valid JSON body" }),
);

const withJsonBody = <I, A, R>(
  schema: Schema.Codec<I, unknown>,
  onExcessProperty: "error" | "ignore",
  run: (body: I) => Effect.Effect<A, OperationError, R>,
) =>
  HttpServerRequest.schemaBodyJson(schema, { onExcessProperty }).pipe(
    Effect.matchEffect({
      onFailure: (error) => {
        if (Schema.isSchemaError(error)) {
          return Effect.succeed(
            requestValidationErrorResponse("Payload", error),
          );
        }

        return error.reason instanceof HttpServerError.RequestParseError
          ? Effect.succeed(
              requestValidationErrorResponse("Payload", invalidJsonBody),
            )
          : Effect.die(error);
      },
      onSuccess: run,
    }),
  );

const operations = Effect.map(
  BattlelogApplication,
  (application) => application.operations,
);

const secured = <A, R>(
  run: (
    operations: BattlelogOperations,
    userId: string,
  ) => Effect.Effect<A, OperationError, R>,
) =>
  respond(
    Effect.gen(function* () {
      const userId = yield* currentUserId();
      const services = yield* operations;

      return yield* run(services, userId);
    }),
  );

const publicOperation = <A>(
  run: (operations: BattlelogOperations) => Effect.Effect<A, OperationError>,
) => respond(Effect.flatMap(operations, run));

const dashboardQuery = (query: GetDashboardBattlesQuery): BattleListQuery => ({
  ...query,
  size: query.size ?? 20,
  sortOrder: query.sortOrder ?? "desc",
  includeTotal: query.includeTotal ?? false,
  type: query.type ? [...query.type] : undefined,
  characterId: query.characterId ? [...query.characterId] : undefined,
  result: query.result ? [...query.result] : undefined,
});

const analyticsQuery = (
  query: GetBattleAnalyticsQuery,
): BattleAnalyticsCriteria => ({ ...query });

const statisticsQuery = (
  query: GetCombatProfileQuery,
): BattleStatisticsQuery => ({
  ...query,
  size: query.size ?? 20,
  sortBy: query.sortBy ?? "totalBattles",
  sortOrder: query.sortOrder ?? "desc",
  includeTotal: query.includeTotal ?? false,
});

const playerVsPlayerQuery = (
  query: GetPlayerVsPlayerBattlesQuery,
): PlayerVsPlayerQuery => ({
  ...statisticsQuery(query),
  opponentId: query.opponentId,
  excludeBattleId: query.excludeBattleId,
});

const BattlelogHandlers = Layer.mergeAll(
  HttpApiBuilder.group(BattlelogApi, "health", (handlers) =>
    handlers.handle("healthCheck", () => Effect.void),
  ),
  HttpApiBuilder.group(BattlelogApi, "battles", (handlers) =>
    handlers
      .handleRaw("createBattle", () =>
        secured(({ battles }, userId) =>
          withJsonBody(CreateBattleSchema, "error", (data: CreateBattleInput) =>
            battles.createBattle(data, userId),
          ),
        ),
      )
      .handle("getDashboardBattles", ({ query }) =>
        secured(({ battles }, userId) =>
          battles.getDashboardBattles(dashboardQuery(query), userId),
        ),
      )
      .handle("getUserCharacters", () =>
        secured(({ battles }, userId) => battles.getUserCharacters(userId)),
      )
      .handle("getBattleAnalytics", ({ query }) =>
        secured(({ battles }, userId) =>
          battles.getBattleAnalytics(analyticsQuery(query), userId),
        ),
      )
      .handle("getAbyssSeasons", ({ query }) =>
        secured(({ battles }, userId) =>
          battles.getAbyssSeasons(
            {
              characterId: query.characterId,
              world: query.world,
            } satisfies AbyssSeasonsQuery,
            userId,
          ),
        ),
      )
      .handle("getCombatProfile", ({ query }) =>
        secured(({ battles }, userId) =>
          battles.getCombatProfile(statisticsQuery(query), userId),
        ),
      )
      .handle("getProfessionWinRate", ({ query }) =>
        secured(({ battles }, userId) =>
          battles.getProfessionWinRate(statisticsQuery(query), userId),
        ),
      )
      .handle("getHeadToHead", ({ query }) =>
        secured(({ battles }, userId) =>
          battles.getHeadToHead(statisticsQuery(query), userId),
        ),
      )
      .handle("getCurrentStreak", ({ query }) =>
        secured(({ battles }, userId) =>
          battles.getCurrentStreak(statisticsQuery(query), userId),
        ),
      )
      .handle("getBattleDuration", ({ query }) =>
        secured(({ battles }, userId) =>
          battles.getBattleDuration(statisticsQuery(query), userId),
        ),
      )
      .handle("getPhGrowth", ({ query }) =>
        secured(({ battles }, userId) =>
          battles.getPhGrowth(statisticsQuery(query), userId),
        ),
      )
      .handle("getRatingGrowth", ({ query }) =>
        secured(({ battles }, userId) =>
          battles.getRatingGrowth(statisticsQuery(query), userId),
        ),
      )
      .handle("getRatingDeltaByOpponent", ({ query }) =>
        secured(({ battles }, userId) =>
          battles.getRatingDeltaByOpponent(statisticsQuery(query), userId),
        ),
      )
      .handle("getPlayerVsPlayerBattles", ({ query }) =>
        secured(({ battles }, userId) =>
          battles.getPlayerVsPlayerBattles(playerVsPlayerQuery(query), userId),
        ),
      )
      .handle("searchWarriors", ({ query }) =>
        secured(({ battles }, userId) =>
          battles.searchWarriors(query.q ?? "", userId),
        ),
      )
      .handle("getBattleTimeline", ({ params }) =>
        secured(({ battles }, userId) =>
          battles.getBattleTimeline(params.battleId, userId),
        ),
      )
      .handle("getBattle", ({ params }) =>
        secured(({ battles }, userId) =>
          battles.getBattle(params.battleId, userId),
        ),
      )
      .handle("deleteBattle", ({ params }) =>
        secured(({ battles }, userId) =>
          battles.deleteBattle(params.battleId, userId),
        ),
      )
      .handleRaw("updateBattle", ({ params }) =>
        secured(({ battles }, userId) =>
          withJsonBody(UpdateBattleSchema, "error", (data: BattleUpdate) =>
            battles.updateBattle(params.battleId, data, userId),
          ),
        ),
      )
      .handle("getBattleRawData", ({ params }) =>
        secured(({ battles }, userId) =>
          battles.getBattleRawData(params.battleId, userId),
        ),
      ),
  ),
  HttpApiBuilder.group(BattlelogApi, "weapon-kills", (handlers) =>
    handlers
      .handleRaw("recordWeaponKills", () =>
        secured(({ weaponKills }, userId) =>
          withJsonBody(
            RecordWeaponKillsSchema,
            "ignore",
            (data: RecordWeaponKillsInput) =>
              weaponKills.recordWeaponKills(data, userId),
          ),
        ),
      )
      .handle("getCharacterWeaponKills", ({ params }) =>
        secured(({ weaponKills }) =>
          weaponKills.getCharacterWeaponKills(params),
        ),
      ),
  ),
  HttpApiBuilder.group(BattlelogApi, "public-battles", (handlers) =>
    handlers
      .handle("getPublicBattle", ({ params }) =>
        publicOperation(({ publicBattles }) =>
          publicBattles.getPublicBattle(params.battleId),
        ),
      )
      .handle("getPublicBattleRaw", ({ params }) =>
        publicOperation(({ publicBattles }) =>
          publicBattles.getPublicBattleRaw(params.battleId),
        ),
      )
      .handle("getPublicBattleTimeline", ({ params }) =>
        publicOperation(({ publicBattles }) =>
          publicBattles.getPublicBattleTimeline(params.battleId),
        ),
      ),
  ),
).pipe(
  Layer.provide(
    Layer.merge(
      BearerSecurityPassthrough,
      apiKeyEndpointPolicyLayer("battlelog"),
    ),
  ),
);

export const BattlelogRoutes = serviceApiRoutes(BattlelogApi, {
  documentation: new URL("../../openapi.yaml", import.meta.url),
}).pipe(
  Layer.provide(BattlelogHandlers),
  Layer.provide(SchemaErrorResponseLive),
);

export const BattlelogHttpServer = Layer.unwrap(
  Effect.map(BattlelogApplication, (application) =>
    serviceHttpServer({
      routes: BattlelogRoutes.pipe(
        HttpRouter.provideRequest(
          Layer.succeed(BattlelogApplication, application),
        ),
      ),
      port: application.port,
    }),
  ),
);
