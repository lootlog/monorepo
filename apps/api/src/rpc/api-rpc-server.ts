import {
  ApiOperatorRpcGroup,
  ApiRpcGroup,
  ApiServedRpcGroup,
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
import { isUndefined, omitBy } from "es-toolkit";
import {
  FetchHttpClient,
  HttpClient,
  HttpClientRequest,
  HttpRouter,
  HttpServer,
} from "effect/http";
import { HttpApiClient } from "effect/http-api";
import { and, eq } from "drizzle-orm";
import { ApiDatabase } from "#src/database/drizzle/database";
import { discordLiveBoardTable } from "#src/database/drizzle/notification.schema";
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
import { LootlogApi } from "#src/http-api/lootlog-api";
import {
  renderBingoBoardPng,
  renderEventWrappedCardPng,
} from "#src/rpc/discord-card-images";
import {
  getGuildByIdOrVanityUrl,
  getMemberIdentity,
  getUserGuildPermissions,
} from "#src/rpc/internal-guilds-rpc";
import { extractLexicalPlainText } from "#src/rpc/lexical-plain-text";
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

const isReadStatusFailure = Schema.is(
  Schema.Union([
    RpcUnauthorizedError,
    RpcForbiddenError,
    RpcNotFoundError,
    RpcUnavailableError,
  ]),
);

const isMutationStatusFailure = Schema.is(
  Schema.Union([
    RpcBadRequestError,
    RpcUnauthorizedError,
    RpcForbiddenError,
    RpcNotFoundError,
    RpcUnavailableError,
  ]),
);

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

const auraGrantsUnavailable = <A>(
  operation: Effect.Effect<A, CharacterAurasOperationError>,
) =>
  Effect.catchTag(operation, "CharacterAurasOperationError", (error) =>
    Effect.logError("Character aura grant operation failed", error.cause).pipe(
      Effect.andThen(Effect.fail(new RpcUnavailableError())),
    ),
  );

const unavailableWhenFailing =
  (message: string) =>
  <A, E>(operation: Effect.Effect<A, E>) =>
    Effect.catch(operation, (error) =>
      Effect.logError(message, error).pipe(
        Effect.andThen(Effect.fail(new RpcUnavailableError())),
      ),
    );

const plansUnavailable = unavailableWhenFailing(
  "Plan entitlement operation failed",
);

const featuresUnavailable = unavailableWhenFailing(
  "Platform feature operation failed",
);

const operatorUnavailable = (error: OrganizationOperatorFailure) =>
  Effect.logError("Organization operator call failed", error).pipe(
    Effect.andThen(Effect.fail(new RpcUnavailableError())),
  );

const operatorRead = <A>(
  effect: Effect.Effect<A, OrganizationOperatorFailure>,
) => Effect.catch(effect, operatorUnavailable);

const operatorTarget = <A>(
  effect: Effect.Effect<A, OrganizationOperatorFailure>,
) =>
  Effect.catch(
    effect,
    (error): Effect.Effect<never, RpcNotFoundError | RpcUnavailableError> =>
      error._tag === "OrganizationNotFound"
        ? Effect.fail(new RpcNotFoundError())
        : operatorUnavailable(error),
  );

const operatorRefresh = <A>(
  effect: Effect.Effect<A, OrganizationOperatorFailure>,
) =>
  Effect.catch(
    effect,
    (
      error,
    ): Effect.Effect<
      never,
      RpcBadRequestError | RpcNotFoundError | RpcUnavailableError
    > => {
      if (error._tag === "OrganizationSyncCooldown")
        return Effect.fail(
          new RpcBadRequestError({ message: "Discord sync refresh cooldown" }),
        );

      if (error._tag === "OrganizationNotFound")
        return Effect.fail(new RpcNotFoundError());

      return operatorUnavailable(error);
    },
  );

const makeApiRpcHandlers = <E, R>(routes: Layer.Layer<never, E, R>) =>
  Layer.unwrap(
    Effect.gen(function* () {
      const withInternalGuilds = Effect.provideService(
        InternalGuildsData,
        yield* InternalGuildsData,
      );

      const auras = yield* CharacterAurasData;
      const database = yield* ApiDatabase;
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

      const inProcessFetch = Object.assign(
        (input: string | URL | Request, init?: RequestInit) =>
          web.handler(new Request(input, init)),
        { preconnect: () => {} },
      );

      const asMember = makeMemberCaller(inProcessFetch, isReadStatusFailure);

      const asMemberMutation = makeMemberCaller(
        inProcessFetch,
        isMutationStatusFailure,
      );

      const callBattlelogRpc = <A, E>(
        run: (client: NonNullable<typeof battlelogRpc>) => Effect.Effect<A, E>,
      ): Effect.Effect<A, RpcUnavailableError> =>
        battlelogRpc
          ? run(battlelogRpc).pipe(
              Effect.mapError(
                () =>
                  new RpcUnavailableError({
                    message: "Battlelog RPC unavailable",
                  }),
              ),
            )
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
          asMember(actor, api.users.UsersControllerGetCurrentUserGuilds()).pipe(
            Effect.catchTags({
              RpcForbiddenError: () => Effect.fail(new RpcUnavailableError()),
              RpcNotFoundError: () => Effect.fail(new RpcUnavailableError()),
            }),
          ),
        listGuildEvents: ({ guildId, ...actor }) =>
          asMember(
            actor,
            api.events.listEvents({ params: { guildId }, query: {} }),
          ),
        getEventRanking: ({ guildId, eventId, ...actor }) =>
          asMember(
            actor,
            api.events.listEventRanking({ params: { guildId, eventId } }),
          ),
        getEventTimers: ({ guildId, eventId, world, ...actor }) =>
          asMember(
            actor,
            api.events.listEventHeroTimers({
              params: { guildId, eventId },
              query: { world },
            }),
          ),
        getEventWrapped: ({ guildId, eventId, ...actor }) =>
          asMember(
            actor,
            api.events.showEventWrapped({ params: { guildId, eventId } }),
          ),
        listGuildTimers: ({ guildId, world, ...actor }) =>
          asMember(
            actor,
            api.timers.TimersControllerGetTimers({
              params: { guildId },
              query: defined({ world }),
            }),
          ),
        getGuildKillStats: ({ guildId, period, npcTypes, ...actor }) =>
          asMember(
            actor,
            api.kills.KillsControllerGetGuildKillStats({
              params: { guildId },
              query: defined({ period, npcTypes }),
            }),
          ),
        getGuildTopKilledNpcs: ({ guildId, limit, search, period, ...actor }) =>
          asMember(
            actor,
            api.kills.KillsControllerGetGuildTopNpcs({
              params: { guildId },
              query: defined({ limit, search, period }),
            }),
          ),
        getNpcKillers: ({ guildId, npcId, limit, period, ...actor }) =>
          asMember(
            actor,
            api.kills.KillsControllerGetNpcKillers({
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
            api.loots.LootsControllerFetchLootsByGuildId({
              params: { guildId },
              query: defined({ limit, players, npcs, rarities, itemNames }),
            }),
          ),
        listUserReservations: ({ status, ...actor }) =>
          asMember(
            actor,
            api.reservations.listMyReservations({ query: defined({ status }) }),
          ),
        listGuildReservationSpots: ({ guildId, ...actor }) =>
          asMember(
            actor,
            api.reservations.listReservationSpots({ params: { guildId } }),
          ),
        listGuildBingoBoards: ({ guildId, ...actor }) =>
          asMember(
            actor,
            api.bingo.BingoControllerListBoards({ params: { guildId } }),
          ),
        getGuildBingoBoard: ({ guildId, boardId, ...actor }) =>
          asMember(
            actor,
            api.bingo.BingoControllerGetBoard({ params: { guildId, boardId } }),
          ),
        getGuildStatsCard: ({ guildId }) =>
          Effect.tryPromise({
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
          }).pipe(
            Effect.flatMap(
              ({
                status,
                body,
              }): Effect.Effect<
                Uint8Array,
                RpcNotFoundError | RpcUnavailableError
              > => {
                if (status === 200) return Effect.succeed(body);

                if (status === 404) return Effect.fail(new RpcNotFoundError());

                return Effect.fail(
                  new RpcUnavailableError({
                    message: `API answered ${status}`,
                  }),
                );
              },
            ),
          ),
        listGuildDocs: ({ guildId, ...actor }) =>
          asMember(
            actor,
            api.docs.DocsControllerGetDocuments({ params: { guildId } }).pipe(
              Effect.map(({ items }) =>
                items.map((doc) => ({
                  id: doc.id,
                  title: doc.title,
                  updatedAt: doc.updatedAt,
                  updatedByName: doc.updatedBy.name,
                })),
              ),
            ),
          ),
        getGuildDoc: ({ guildId, docId, ...actor }) =>
          asMember(
            actor,
            api.docs
              .DocsControllerGetDocument({ params: { guildId, docId } })
              .pipe(
                Effect.map((doc) => ({
                  id: doc.id,
                  title: doc.title,
                  updatedAt: doc.updatedAt,
                  updatedByName: doc.updatedBy.name,
                  contentText: extractLexicalPlainText(doc.content),
                })),
              ),
          ),
        listUserWatchedItems: (actor) =>
          asMember(
            actor,
            api.notifications.NotificationsUserControllerGetWatchedItems().pipe(
              Effect.map((items) =>
                items.map((item) => ({
                  id: item.id,
                  itemId: item.itemId,
                  itemName: item.itemName,
                  world: item.world,
                  enabled: item.enabled,
                })),
              ),
            ),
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
              ? api.notifications.NotificationsUserControllerQuickAddWatchedItem(
                  {
                    payload: { itemId, itemName, world, guildId },
                  },
                )
              : api.notifications.NotificationsUserControllerCreateWatchedItem({
                  payload: { itemId, itemName, world, guildIds: [] },
                })
            ).pipe(
              Effect.map((item) => ({
                id: item.id,
                itemId: item.itemId,
                itemName: item.itemName,
                world: item.world,
                enabled: item.enabled,
              })),
            ),
          ),
        deleteUserWatchedItem: ({ watchedItemId, ...actor }) =>
          asMemberMutation(
            actor,
            api.notifications
              .NotificationsUserControllerDeleteWatchedItem({
                params: { watchedItemId },
              })
              .pipe(Effect.as({ success: true })),
          ),
        listGuildRoles: ({ guildId, ...actor }) =>
          asMember(
            actor,
            api.roles
              .RolesControllerGetGuildRoles({ params: { guildId } })
              .pipe(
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
            api.notifications
              .NotificationsGuildControllerGetGuildTargets({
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
            api.bingo.BingoControllerGetBoard({ params: { guildId, boardId } }),
          ).pipe(
            Effect.flatMap((detail) =>
              renderBingoBoardPng({
                name: detail.board.name,
                world: detail.board.world,
                mode: detail.board.mode,
                size: detail.board.size,
                viewerCompletedTiles: detail.board.viewerCompletedTiles,
                viewerCompletedLines: detail.board.viewerCompletedLines,
                viewerTotalPoints: detail.board.viewerTotalPoints,
                viewerMemberId: detail.viewerMemberId,
                tiles: detail.tiles,
              }).pipe(
                Effect.mapError(
                  () =>
                    new RpcUnavailableError({
                      message: "Failed to render Bingo board image",
                    }),
                ),
              ),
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
            api.bingo.BingoControllerUpdateTileProgress({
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
          asMemberMutation(
            actor,
            api.reservations.createReservation({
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
          asMemberMutation(
            actor,
            api.reservations
              .deleteMyReservation({
                params: { reservationId },
              })
              .pipe(Effect.as({ success: true })),
          ),
        resetGuildTimer: ({ guildId, timerKey, world, ...actor }) =>
          asMemberMutation(
            actor,
            api.timers.TimersControllerResetTimer({
              params: { guildId, timerIdentifier: timerKey },
              payload: { world },
            }),
          ),
        deleteGuildTimer: ({ guildId, timerKey, world, ...actor }) =>
          asMemberMutation(
            actor,
            api.timers
              .TimersControllerDeleteTimer({
                params: { guildId, timerIdentifier: timerKey },
                query: { world },
              })
              .pipe(Effect.as({ success: true })),
          ),
        getEventWrappedCard: ({ guildId, eventId, ...actor }) =>
          Effect.all(
            [
              asMember(
                actor,
                api.events.showEvent({ params: { guildId, eventId } }),
              ),
              asMember(
                actor,
                api.events.showEventWrapped({ params: { guildId, eventId } }),
              ),
            ],
            { concurrency: "unbounded" },
          ).pipe(
            Effect.flatMap(([event, wrapped]) =>
              renderEventWrappedCardPng({
                eventName: event.name,
                world: event.world,
                totalKills: wrapped.overview.totalKills,
                participantCount: wrapped.overview.participantCount,
                totalPoints: wrapped.overview.totalPoints,
                coveragePercentage: wrapped.overview.coveragePercentage,
                totalLoots: wrapped.overview.totalLoots,
                topHunter: wrapped.leaders.topHunter.winner
                  ? `${wrapped.leaders.topHunter.winner.member.name} (${wrapped.leaders.topHunter.winner.primaryValue})`
                  : null,
                topScorer: wrapped.leaders.topScorer.winner
                  ? `${wrapped.leaders.topScorer.winner.member.name} (${wrapped.leaders.topScorer.winner.primaryValue.toFixed(1)} pkt)`
                  : null,
                longestDuty: wrapped.leaders.longestDuty.winner
                  ? `${wrapped.leaders.longestDuty.winner.member.name} (${(wrapped.leaders.longestDuty.winner.primaryValue / 3600).toFixed(1)} h)`
                  : null,
              }).pipe(
                Effect.mapError(
                  () =>
                    new RpcUnavailableError({
                      message: "Failed to render event wrapped card",
                    }),
                ),
              ),
            ),
          ),
        listEventMaps: ({ guildId, eventId, ...actor }) =>
          asMember(
            actor,
            api.events.listEventMaps({ params: { guildId, eventId } }).pipe(
              Effect.map((response) =>
                response.heroNpcs.map((hero) => ({
                  heroId: hero.id,
                  npcName: hero.npcName,
                  npcLvl: hero.npcLvl ?? null,
                  maps: [
                    ...hero.maps,
                    ...hero.locations.flatMap((location) => location.maps),
                  ].map((map) => ({
                    id: map.id,
                    mapId: map.mapId,
                    mapName: map.mapName,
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
          asMemberMutation(
            actor,
            api.events
              .EventsAssignmentControllerSelfAssignMember({
                params: { guildId, eventId, mapId },
              })
              .pipe(Effect.as({ success: true })),
          ),
        selfUnassignEventMap: ({ guildId, eventId, mapId, ...actor }) =>
          asMemberMutation(
            actor,
            api.events
              .EventsAssignmentControllerSelfUnassignMember({
                params: { guildId, eventId, mapId },
              })
              .pipe(Effect.as({ success: true })),
          ),
        getUserAbyssSummary: ({ userId, characterId, world }) =>
          callBattlelogRpc((client) =>
            client.userAbyssSummary({ userId, characterId, world }),
          ),
        getUserRecentBattles: ({
          userId,
          characterId,
          world,
          matchmaking,
          size,
        }) =>
          callBattlelogRpc((client) =>
            client.userRecentBattles({
              userId,
              characterId,
              world,
              matchmaking,
              size,
            }),
          ),
        getUserOpponentRecords: ({
          userId,
          search,
          characterId,
          world,
          size,
        }) =>
          callBattlelogRpc((client) =>
            client.userOpponentRecords({
              userId,
              search,
              characterId,
              world,
              size,
            }),
          ),
        listAllLiveBoards: () =>
          database
            .select()
            .from(discordLiveBoardTable)
            .pipe(
              Effect.mapBoth({
                onSuccess: (rows) => {
                  const boards: Array<{
                    readonly guildId: string;
                    readonly channelId: string;
                    readonly messageId: string;
                    readonly kind: "timers" | "reservations" | "event";
                    readonly world: string | null;
                    readonly ownerDiscordId: string;
                  }> = [];

                  for (const row of rows) {
                    const kind = row.kind;

                    if (
                      kind === "timers" ||
                      kind === "reservations" ||
                      kind === "event"
                    ) {
                      boards.push({
                        guildId: row.guildId,
                        channelId: row.channelId,
                        messageId: row.messageId,
                        kind,
                        world: row.world,
                        ownerDiscordId: row.ownerDiscordId,
                      });
                    }
                  }

                  return boards;
                },
                onFailure: () =>
                  new RpcUnavailableError({
                    message: "Failed to list live boards",
                  }),
              }),
            ),
        upsertLiveBoard: (board) =>
          database
            .insert(discordLiveBoardTable)
            .values({
              guildId: board.guildId,
              channelId: board.channelId,
              messageId: board.messageId,
              kind: board.kind,
              world: board.world,
              ownerDiscordId: board.ownerDiscordId,
              updatedAt: new Date(),
            })
            .onConflictDoUpdate({
              target: [
                discordLiveBoardTable.channelId,
                discordLiveBoardTable.kind,
              ],
              set: {
                messageId: board.messageId,
                world: board.world,
                ownerDiscordId: board.ownerDiscordId,
                updatedAt: new Date(),
              },
            })
            .pipe(
              Effect.as(board),
              Effect.mapError(
                () =>
                  new RpcUnavailableError({
                    message: "Failed to save live board",
                  }),
              ),
            ),
        deleteLiveBoard: ({ guildId, channelId, kind }) =>
          database
            .delete(discordLiveBoardTable)
            .where(
              and(
                eq(discordLiveBoardTable.guildId, guildId),
                eq(discordLiveBoardTable.channelId, channelId),
                eq(discordLiveBoardTable.kind, kind),
              ),
            )
            .returning({ messageId: discordLiveBoardTable.messageId })
            .pipe(
              Effect.mapBoth({
                onSuccess: (rows) => ({
                  deletedMessageId: rows[0]?.messageId ?? null,
                }),
                onFailure: () =>
                  new RpcUnavailableError({
                    message: "Failed to delete live board",
                  }),
              }),
            ),
      });

      const operatorHandlers = ApiOperatorRpcGroup.toLayer({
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

export const makeApiRpcRoutes = <E, R>(routes: Layer.Layer<never, E, R>) =>
  Layer.unwrap(
    Effect.map(ApiRuntimeConfig, (config) =>
      serviceRpcRoutes({
        group: ApiServedRpcGroup,
        handlers: makeApiRpcHandlers(routes),
        callerTokens: config.rpc.callerTokens,
        spanPrefix: "api.rpc",
      }),
    ),
  );

export const makeApiRpcServer = <E, R>(routes: Layer.Layer<never, E, R>) =>
  Layer.unwrap(
    Effect.map(ApiRuntimeConfig, (config) =>
      serviceRpcServer({
        group: ApiServedRpcGroup,
        handlers: makeApiRpcHandlers(routes),
        callerTokens: config.rpc.callerTokens,
        port: config.rpc.port,
        spanPrefix: "api.rpc",
      }),
    ),
  );
