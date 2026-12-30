import { makeUserPremium } from "#src/plans/user-premium";
import {
  ApiOperatorRpcGroup,
  ApiRpcGroup,
  ApiServedRpcGroup,
  type RpcWatchedItem,
} from "@lootlog/rpc/api";
import { BattlelogRpcGroup } from "@lootlog/rpc/battlelog";
import { makeRpcClient } from "@lootlog/rpc/client";
import {
  RpcBadRequestError,
  RpcForbiddenError,
  RpcNotFoundError,
  RpcUnauthorizedError,
  RpcUnavailableError,
} from "@lootlog/rpc/errors";
import { serviceRpcRoutes, serviceRpcServer } from "@lootlog/rpc/server";
import {
  AUTH_DISCORD_ID_HEADER,
  AUTH_USER_ID_HEADER,
} from "@lootlog/schema/api-key-access";
import { Context, Effect, Layer, Option, Schema } from "effect";
import { createAccessPolicy } from "@lootlog/domain/access-policy";
import { Capability } from "@lootlog/schema/permissions";
import { isUndefined, omitBy } from "es-toolkit";
import {
  FetchHttpClient,
  HttpClient,
  HttpClientRequest,
  HttpRouter,
  HttpServer,
} from "effect/http";
import { HttpApiClient } from "effect/http-api";
import type { DocumentListResponse } from "#src/contracts/docs/schemas";
import { ApiDatabase } from "#src/database/drizzle/database";
import { makeNotificationJobStore } from "#src/notifications/jobs/notification-job.repository";
import { DefaultReservationReminderMinutes } from "#src/reservations/reservation-reminders.data-layer";
import { makeLiveBoardHandlers } from "#src/rpc/live-board-handlers";
import {
  CharacterAurasData,
  type CharacterAurasOperationError,
} from "#src/character-auras/character-auras-data";
import { InternalGuildsData } from "#src/guilds/internal-guilds-data";
import { UserPlansData } from "#src/plans/user-plans";
import { PlatformFeaturesData } from "#src/platform-features/platform-features";
import {
  OrganizationOperatorData,
  type OrganizationOperatorFailure,
} from "#src/guilds/organization-operator.data-layer";
import { RecordsData } from "#src/http-api/access/records.access";
import { LootlogApi } from "#src/http-api/lootlog-api";
import { renderBingoBoardPng } from "#src/rpc/discord-card-images";
import {
  getGuildByIdOrVanityUrl,
  getMemberIdentity,
  getUserGuildPermissions,
} from "#src/rpc/internal-guilds-rpc";
import { extractLexicalPlainText } from "#src/rpc/lexical-plain-text";
import { OrganizationContextLookup } from "#src/runtime/auth/organization-context";
import { ApiRuntimeConfig } from "#src/runtime/infrastructure/api-runtime-config";

interface MemberActor {
  readonly userId: string;
  readonly discordId: string;
}

class RpcActor extends Context.Service<RpcActor, MemberActor>()(
  "@lootlog/api/rpc/RpcActor",
) {}

const defined = <Query extends object>(query: Query) =>
  omitBy(query, isUndefined);

const statusFailure = (status: number) => {
  if (status === 400 || status === 409 || status === 422)
    return new RpcBadRequestError({ message: `API answered ${status}` });

  if (status === 401) return new RpcUnauthorizedError();

  if (status === 403) return new RpcForbiddenError();

  if (status === 404) return new RpcNotFoundError();

  return new RpcUnavailableError({ message: `API answered ${status}` });
};

const readErrors = [
  RpcUnauthorizedError,
  RpcForbiddenError,
  RpcNotFoundError,
  RpcUnavailableError,
] as const;

const isReadStatusFailure = Schema.is(Schema.Union(readErrors));

const isMutationStatusFailure = Schema.is(
  Schema.Union([RpcBadRequestError, ...readErrors]),
);

const documentSummary = ({
  id,
  title,
  updatedAt,
  updatedBy,
}: DocumentListResponse["items"][number]) => ({
  id,
  title,
  updatedAt,
  updatedByName: updatedBy.name,
});

const watchedItem = ({
  id,
  itemId,
  itemName,
  world,
  enabled,
}: typeof RpcWatchedItem.Type) => ({ id, itemId, itemName, world, enabled });

const unavailable = (message: string) =>
  Effect.mapError(() => new RpcUnavailableError({ message }));

const makeMemberCaller =
  <TargetError>(
    inProcessFetch: typeof globalThis.fetch,
    isAllowed: (error: unknown) => error is TargetError,
  ) =>
  <A, E>(actor: MemberActor, call: Effect.Effect<A, E, RpcActor>) =>
    call.pipe(
      Effect.provideService(RpcActor, actor),
      Effect.provideService(FetchHttpClient.Fetch, inProcessFetch),
      Effect.mapError((error) =>
        isAllowed(error)
          ? error
          : new RpcUnavailableError({ message: "In-process API call failed" }),
      ),
    );

const logUnavailable =
  (message: string) =>
  <E>(error: E) =>
    Effect.logError(message, error).pipe(
      Effect.andThen(Effect.fail(new RpcUnavailableError())),
    );

const auraUnavailable = logUnavailable("Character aura grant operation failed");

const auraGrantsUnavailable = <A>(
  operation: Effect.Effect<A, CharacterAurasOperationError>,
) =>
  Effect.catchTag(operation, "CharacterAurasOperationError", (error) =>
    auraUnavailable(error.cause),
  );

const plansUnavailable = Effect.catch(
  logUnavailable("Plan entitlement operation failed"),
);

const featuresUnavailable = Effect.catch(
  logUnavailable("Platform feature operation failed"),
);

const operatorUnavailable = logUnavailable("Organization operator call failed");

const operatorRead = Effect.catch(operatorUnavailable);

const operatorTargetErrors = {
  OrganizationNotFound: () => Effect.fail(new RpcNotFoundError()),
  OrganizationSyncCooldown: operatorUnavailable,
  OrganizationOperatorError: operatorUnavailable,
};

const operatorTarget = <A>(
  effect: Effect.Effect<A, OrganizationOperatorFailure>,
) => Effect.catchTags(effect, operatorTargetErrors);

const operatorRefresh = <A>(
  effect: Effect.Effect<A, OrganizationOperatorFailure>,
) =>
  Effect.catchTags(effect, {
    ...operatorTargetErrors,
    OrganizationSyncCooldown: () =>
      Effect.fail(
        new RpcBadRequestError({ message: "Discord sync refresh cooldown" }),
      ),
  });

const makeApiRpcHandlers = <E, R>(routes: Layer.Layer<never, E, R>) =>
  Layer.unwrap(
    Effect.gen(function* () {
      const withInternalGuilds = Effect.provideService(
        InternalGuildsData,
        yield* InternalGuildsData,
      );

      const auras = yield* CharacterAurasData;
      const database = yield* ApiDatabase;
      const { claimDiscordDelivery } = makeNotificationJobStore(database);
      const organizations = yield* OrganizationOperatorData;
      const plans = yield* UserPlansData;
      const features = yield* PlatformFeaturesData;
      const runtimeConfig = yield* ApiRuntimeConfig;

      const battlelogRpc = Option.isSome(runtimeConfig.rpc.battlelog)
        ? yield* makeRpcClient(BattlelogRpcGroup, {
            ...runtimeConfig.rpc.battlelog.value,
            spanPrefix: "api.battlelog-rpc",
          })
        : undefined;

      const organizationContext = yield* OrganizationContextLookup;
      const records = yield* RecordsData;

      const context = (yield* Effect.context<
        Exclude<
          R,
          | HttpRouter.HttpRouter
          | HttpRouter.Provided
          | HttpRouter.Request<string, unknown>
          | Layer.Success<typeof HttpServer.layerServices>
        >
      >()).pipe(Context.omit(HttpRouter.HttpRouter));

      const web = yield* Effect.acquireRelease(
        Effect.sync(() =>
          HttpRouter.toWebHandler(
            Layer.mergeAll(
              // SAFETY: ProcessHandlerInfrastructure services are provided via `context`, leaving only HttpRouter/HttpServer provided by `toWebHandler`.
              routes.pipe(
                Layer.provide(Layer.succeedContext(context)),
              ) as Layer.Layer<never, E, HttpRouter.HttpRouter>,
              HttpServer.layerServices,
            ),
            { disableLogger: true },
          ),
        ),
        (boundary) => Effect.promise(() => boundary.dispose()),
      );

      const makeInProcessFetch = (requestContext?: Context.Context<never>) =>
        Object.assign(
          (input: string | URL | Request, init?: RequestInit) =>
            web.handler(new Request(input, init), requestContext),
          { preconnect: () => {} },
        );

      const inProcessFetch = makeInProcessFetch();
      const asMember = makeMemberCaller(inProcessFetch, isReadStatusFailure);

      const asMemberMutation = makeMemberCaller(
        inProcessFetch,
        isMutationStatusFailure,
      );

      const asReservationCreator = makeMemberCaller(
        makeInProcessFetch(Context.make(DefaultReservationReminderMinutes, 15)),
        isMutationStatusFailure,
      );

      const acknowledge = <A, E>(
        actor: MemberActor,
        call: Effect.Effect<A, E, RpcActor>,
      ) =>
        asMemberMutation(
          actor,
          call.pipe(Effect.as({ success: true as const })),
        );

      const callBattlelogRpc = <A, E>(
        run: (client: NonNullable<typeof battlelogRpc>) => Effect.Effect<A, E>,
      ): Effect.Effect<A, RpcUnavailableError> =>
        battlelogRpc
          ? run(battlelogRpc).pipe(unavailable("Battlelog RPC unavailable"))
          : Effect.fail(
              new RpcUnavailableError({
                message: "Battlelog RPC not configured",
              }),
            );

      const inProcess = yield* HttpClient.HttpClient.pipe(
        Effect.provide(FetchHttpClient.layer),
      );

      const api = yield* HttpApiClient.makeWith(LootlogApi, {
        baseUrl: "http://api.internal",
        httpClient: inProcess.pipe(
          HttpClient.mapRequestEffect((request) =>
            Effect.map(RpcActor, (actor) =>
              HttpClientRequest.setHeaders(request, {
                [AUTH_USER_ID_HEADER]: actor.userId,
                [AUTH_DISCORD_ID_HEADER]: actor.discordId,
              }),
            ),
          ),
          HttpClient.transformResponse(
            Effect.flatMap((response) =>
              response.status >= 200 && response.status < 300
                ? Effect.succeed(response)
                : Effect.fail(statusFailure(response.status)),
            ),
          ),
        ),
      });

      const memberHandlers = ApiRpcGroup.toLayer({
        getUserGuildPermissions: (query) =>
          getUserGuildPermissions(query).pipe(withInternalGuilds),
        getGuildByIdOrVanityUrl: (lookup) =>
          getGuildByIdOrVanityUrl(lookup).pipe(withInternalGuilds),
        getMemberIdentity: (lookup) =>
          getMemberIdentity(lookup).pipe(withInternalGuilds),
        getUserLimits: ({ userId }) => plansUnavailable(plans.limits(userId)),
        getUserAccessibleGuilds: (actor) =>
          asMember(actor, api.getCurrentUserGuilds()).pipe(
            Effect.catchTags({
              RpcForbiddenError: () => Effect.fail(new RpcUnavailableError()),
              RpcNotFoundError: () => Effect.fail(new RpcUnavailableError()),
            }),
          ),
        listGuildEvents: ({ guildId, ...actor }) =>
          asMember(
            actor,
            api.listEvents({
              params: { guildId },
              query: { activeOnly: false },
            }),
          ),
        getEventRanking: ({ guildId, eventId, from, to, ...actor }) =>
          asMember(
            actor,
            api.listEventRanking({
              params: { guildId, eventId },
              query: defined({ from, to }),
            }),
          ),
        getEventTimers: ({ guildId, eventId, ...actor }) =>
          asMember(
            actor,
            api.listEventHeroTimers({
              params: { guildId, eventId },
            }),
          ),
        listEventActions: ({ guildId, eventId, ...actor }) =>
          asMember(
            actor,
            api
              .listEventAudit({ params: { guildId, eventId } })
              .pipe(
                Effect.map((rows) =>
                  rows.map(({ id, action, at }) => ({ id, action, at })),
                ),
              ),
          ),
        getEventAnalytics: ({ guildId, eventId, ...actor }) =>
          asMember(
            actor,
            api.showEventAnalytics({ params: { guildId, eventId } }),
          ),
        listGuildTimers: ({ guildId, world, ...actor }) =>
          asMember(
            actor,
            api.getTimers({
              params: { guildId },
              query: defined({ world }),
            }),
          ),
        getGuildKillStats: ({ guildId, period, npcTypes, ...actor }) =>
          asMember(
            actor,
            api.getGuildKillStats({
              params: { guildId },
              query: defined({ period, npcTypes }),
            }),
          ),
        getGuildTopKilledNpcs: ({ guildId, limit, search, period, ...actor }) =>
          asMember(
            actor,
            api.getGuildTopNpcs({
              params: { guildId },
              query: defined({ limit, search, period }),
            }),
          ),
        getNpcKillers: ({ guildId, npcId, limit, period, ...actor }) =>
          asMember(
            actor,
            api.getNpcKillers({
              params: { guildId, npcId: String(npcId) },
              query: defined({ limit, period }),
            }),
          ),
        listGuildLoots: ({
          guildId,
          limit,
          players,
          npcs,
          rarities,
          itemNames,
          ...actor
        }) =>
          asMember(
            actor,
            api.fetchLootsByGuildId({
              params: { guildId },
              query: defined({ limit, players, npcs, rarities, itemNames }),
            }),
          ),
        listGuildMembersSummary: ({ guildId, ...actor }) =>
          asMember(
            actor,
            api.getGuildMembersSummary({
              params: { guildId },
            }),
          ),
        getGuildMemberLootSummary: ({ guildId, period, userId, discordId }) =>
          Effect.gen(function* () {
            const context = yield* organizationContext
              .lookup({ userId, discordId, guildId })
              .pipe(
                Effect.catchTags({
                  OrganizationNotFound: () =>
                    Effect.fail(new RpcNotFoundError()),
                  ReauthenticationRequired: () =>
                    Effect.fail(new RpcUnauthorizedError()),
                }),
              );

            if (
              context === null ||
              !context.permissions.includes(Capability.LOOTLOG_LOOTS_READ)
            ) {
              return yield* new RpcForbiddenError();
            }

            return yield* records
              .getMemberLootSummary(
                {
                  userId,
                  discordId,
                  guild: context.guild,
                  roles: context.roles,
                  accessPolicy: createAccessPolicy({
                    capabilities: context.permissions,
                  }),
                },
                period,
              )
              .pipe(unavailable("Member loot summary unavailable"));
          }),
        listUserReservations: ({ status, ...actor }) =>
          asMember(
            actor,
            api.listMyReservations({ query: defined({ status }) }),
          ),
        listGuildReservationSpots: ({ guildId, ...actor }) =>
          asMember(actor, api.listReservationSpots({ params: { guildId } })),
        listGuildBingoBoards: ({ guildId, ...actor }) =>
          asMember(actor, api.listBingoBoards({ params: { guildId } })),
        getGuildBingoBoard: ({ guildId, boardId, ...actor }) =>
          asMember(actor, api.getBingoBoard({ params: { guildId, boardId } })),
        getGuildStatsCard: ({ guildId }) =>
          Effect.gen(function* () {
            const { status, body } = yield* Effect.tryPromise({
              try: async () => {
                const response = await inProcessFetch(
                  `http://api.internal/public/guilds/${encodeURIComponent(guildId)}/stats-card.png`,
                );

                return {
                  status: response.status,
                  body: new Uint8Array(await response.arrayBuffer()),
                };
              },
              catch: () =>
                new RpcUnavailableError({
                  message: "In-process API call failed",
                }),
            });

            if (status === 200) return body;

            if (status === 404) return yield* new RpcNotFoundError();

            return yield* new RpcUnavailableError({
              message: `API answered ${status}`,
            });
          }),
        listGuildDocs: ({ guildId, ...actor }) =>
          asMember(
            actor,
            api
              .getGuildDocuments({ params: { guildId } })
              .pipe(Effect.map(({ items }) => items.map(documentSummary))),
          ),
        getGuildDoc: ({ guildId, docId, ...actor }) =>
          asMember(
            actor,
            api.getGuildDocument({ params: { guildId, docId } }).pipe(
              Effect.map((doc) => ({
                ...documentSummary(doc),
                contentText: extractLexicalPlainText(doc.content),
              })),
            ),
          ),
        listUserWatchedItems: (actor) =>
          asMember(
            actor,
            api
              .getWatchedItems()
              .pipe(Effect.map((items) => items.map(watchedItem))),
          ),
        createUserWatchedItem: ({
          itemId,
          itemName,
          world,
          guildId,
          ...actor
        }) =>
          asMemberMutation(
            actor,
            (guildId
              ? api.quickAddWatchedItem({
                  payload: { itemId, itemName, world, guildId },
                })
              : api.createWatchedItem({
                  payload: { itemId, itemName, world, guildIds: [] },
                })
            ).pipe(Effect.map(watchedItem)),
          ),
        deleteUserWatchedItem: ({ watchedItemId, ...actor }) =>
          acknowledge(
            actor,
            api.deleteWatchedItem({
              params: { watchedItemId },
            }),
          ),
        listGuildRoles: ({ guildId, ...actor }) =>
          asMember(
            actor,
            api.getGuildRoles({ params: { guildId } }).pipe(
              Effect.map((roles) =>
                roles.map((role) => ({
                  id: role.id,
                  name: role.name,
                  color: role.color ?? null,
                  permissions: [...role.permissions],
                  lvlRangeFrom: role.lvlRangeFrom ?? null,
                  lvlRangeTo: role.lvlRangeTo ?? null,
                })),
              ),
            ),
          ),
        listGuildNotificationTargets: ({ guildId, ...actor }) =>
          asMember(
            actor,
            api
              .getGuildTargets({
                params: { guildId },
              })
              .pipe(
                Effect.map((targets) =>
                  targets.map((target) => ({
                    id: target.id,
                    externalId: target.externalId,
                    displayName: target.displayName ?? null,
                    active: target.active,
                    canSend: target.canSend,
                  })),
                ),
              ),
          ),
        getGuildBingoBoardImage: ({ guildId, boardId, ...actor }) =>
          asMember(
            actor,
            api.getBingoBoard({ params: { guildId, boardId } }),
          ).pipe(
            Effect.flatMap((detail) =>
              renderBingoBoardPng({
                ...detail.board,
                viewerMemberId: detail.viewerMemberId,
                tiles: detail.tiles,
              }).pipe(unavailable("Failed to render Bingo board image")),
            ),
          ),
        updateBingoTileProgress: ({
          guildId,
          boardId,
          tileId,
          memberId,
          completed,
          ...actor
        }) =>
          asMemberMutation(
            actor,
            api.updateBingoTileProgress({
              params: { guildId, boardId, tileId },
              payload: { memberId, completed },
            }),
          ),
        createGuildReservation: ({
          guildId,
          spotId,
          startsAt,
          endsAt,
          comment,
          reminderMinutesBefore,
          ...actor
        }) =>
          asReservationCreator(
            actor,
            api.createReservation({
              params: { guildId, spotId },
              payload: {
                startsAt,
                endsAt,
                ...defined({
                  comment,
                  reminderMinutesBefore,
                }),
              },
            }),
          ),
        deleteUserReservation: ({ reservationId, ...actor }) =>
          acknowledge(
            actor,
            api.deleteMyReservation({
              params: { reservationId },
            }),
          ),
        resetGuildTimer: ({ guildId, timerKey, world, ...actor }) =>
          asMemberMutation(
            actor,
            api.resetTimer({
              params: { guildId, timerIdentifier: timerKey },
              payload: { world },
            }),
          ),
        deleteGuildTimer: ({ guildId, timerKey, world, ...actor }) =>
          acknowledge(
            actor,
            api.deleteTimer({
              params: { guildId, timerIdentifier: timerKey },
              query: { world },
            }),
          ),
        listEventMaps: ({ guildId, eventId, ...actor }) =>
          asMember(
            actor,
            api.listEventMaps({ params: { guildId, eventId }, query: {} }).pipe(
              Effect.map((response) =>
                response.heroNpcs.map((hero) => ({
                  heroId: hero.id,
                  guardMode:
                    hero.activeGuardMode ?? hero.guardMode ?? "ASSIGNED",
                  npcName: hero.npcName,
                  npcLvl: hero.npcLvl ?? null,
                  maps: [
                    ...hero.maps,
                    ...hero.locations.flatMap((location) => location.maps),
                  ].map((map) => ({
                    id: map.id,
                    mapId: map.mapId,
                    mapName: map.mapName,
                    reliefUntil:
                      map.reliefRequests?.map((request) => request.expiresAt) ??
                      [],
                    assignedMembers: map.assignedMembers.map((member) => ({
                      id: member.id,
                      name: member.name,
                      userId: member.userId,
                    })),
                  })),
                })),
              ),
            ),
          ),
        selfAssignEventMap: ({ guildId, eventId, mapId, ...actor }) =>
          acknowledge(
            actor,
            api.selfAssignEventMember({
              params: { guildId, eventId, mapId },
            }),
          ),
        selfUnassignEventMap: ({ guildId, eventId, mapId, ...actor }) =>
          acknowledge(
            actor,
            api.selfUnassignEventMember({
              params: { guildId, eventId, mapId },
            }),
          ),
        getUserAbyssSummary: ({ discordId: _discordId, ...query }) =>
          callBattlelogRpc((client) => client.userAbyssSummary(query)),
        getUserRecentBattles: ({ discordId: _discordId, ...query }) =>
          callBattlelogRpc((client) => client.userRecentBattles(query)),
        getUserOpponentRecords: ({ discordId: _discordId, ...query }) =>
          callBattlelogRpc((client) => client.userOpponentRecords(query)),
        claimDiscordDelivery: ({ jobId, attempt }) =>
          claimDiscordDelivery(jobId, attempt).pipe(
            unavailable("Discord delivery claim failed"),
          ),
        ...makeLiveBoardHandlers(database),
      });

      const premium = makeUserPremium(database);

      const operatorHandlers = ApiOperatorRpcGroup.toLayer({
        listPremiumHolders: () => plansUnavailable(premium.holders),
        getUserPremium: ({ userId }) => plansUnavailable(premium.get(userId)),
        setUserPremium: (change) => plansUnavailable(premium.set(change)),
        listCharacterAuraGrantHolders: () =>
          auraGrantsUnavailable(auras.listGrantHolders),
        getCharacterAuraGrants: ({ userId }) =>
          auraGrantsUnavailable(auras.getGrants(userId)),
        grantPersonalCharacterAura: ({ operatorUserId, userId, auraId }) =>
          auraGrantsUnavailable(
            auras.grantPersonalAura(operatorUserId, userId, auraId),
          ),
        revokePersonalCharacterAuras: ({ userId }) =>
          auraGrantsUnavailable(auras.revokePersonalAuras(userId)),
        getUserEntitlement: ({ userId }) => plansUnavailable(plans.get(userId)),
        setUserEntitlement: ({ operatorUserId, userId, change }) =>
          plansUnavailable(plans.set(operatorUserId, userId, change)),
        getOrganizationsOverview: () => operatorRead(organizations.getOverview),
        searchOrganizations: (search) =>
          operatorRead(organizations.searchOrganizations(search)),
        getOrganization: ({ guildId }) =>
          operatorTarget(organizations.getOrganization(guildId)),
        listOrganizationMembers: (query) =>
          operatorTarget(organizations.listMembers(query)),
        listUserOrganizations: ({ discordId }) =>
          operatorRead(organizations.listUserOrganizations(discordId)),
        listOrganizationAudit: ({ limit, offset }) =>
          operatorRead(organizations.listAudit(limit, offset)),
        setOrganizationEntitlement: ({ change, ...operator }) =>
          operatorTarget(organizations.setEntitlement(operator, change)),
        clearOrganizationVanityUrl: (operator) =>
          operatorTarget(organizations.clearVanityUrl(operator)),
        refreshOrganizationDiscordSync: (operator) =>
          operatorRefresh(organizations.refreshDiscordSync(operator)),
        suspendOrganization: ({ reason, ...operator }) =>
          operatorTarget(organizations.suspend(operator, reason)),
        resumeOrganization: (operator) =>
          operatorTarget(organizations.resume(operator)),
        listPlatformFeatures: () => featuresUnavailable(features.states),
        setPlatformFeature: ({ change, ...operator }) =>
          featuresUnavailable(features.set(operator, change)),
      });

      return Layer.merge(memberHandlers, operatorHandlers);
    }),
  );

const apiRpcOptions = <E, R>(routes: Layer.Layer<never, E, R>) =>
  Effect.map(ApiRuntimeConfig, (config) => ({
    group: ApiServedRpcGroup,
    handlers: makeApiRpcHandlers(routes),
    callerTokens: config.rpc.callerTokens,
    port: config.rpc.port,
    spanPrefix: "api.rpc",
  }));

export const makeApiRpcRoutes = <E, R>(routes: Layer.Layer<never, E, R>) =>
  Layer.unwrap(Effect.map(apiRpcOptions(routes), serviceRpcRoutes));

export const makeApiRpcServer = <E, R>(routes: Layer.Layer<never, E, R>) =>
  Layer.unwrap(Effect.map(apiRpcOptions(routes), serviceRpcServer));
