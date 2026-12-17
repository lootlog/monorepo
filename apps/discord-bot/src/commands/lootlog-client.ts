import {
  ApiRpcGroup,
  type RpcBingoBoardDetail,
  type RpcBingoBoardList,
  type RpcClaimLiveBoardResult,
  type RpcEventHeroMaps,
  type RpcEventRankingEntry,
  type RpcEventSummary,
  type RpcEventTimer,
  type RpcEventWrapped,
  type RpcGuildDocDetail,
  type RpcGuildDocSummary,
  type RpcGuildKillStats,
  type RpcGuildLootPage,
  type RpcGuildNotificationTargetSummary,
  type RpcGuildRoleSummary,
  type RpcGuildMemberLootSummary,
  type RpcGuildMemberSummary,
  type RpcGuildTimer,
  type RpcNpcKillers,
  type RpcReservation,
  type RpcReservationPage,
  type RpcReservationSpot,
  type RpcSuccess,
  type RpcTopKilledNpcs,
  type RpcWatchedItem,
} from "@lootlog/rpc/api";
import type {
  RpcUserAbyssSummary,
  RpcUserOpponentRecords,
  RpcUserRecentBattles,
} from "@lootlog/rpc/battlelog";
import {
  CatalogRpcGroup,
  type CatalogItemSearchResult,
} from "@lootlog/rpc/catalog";
import {
  boundedRpcCall,
  makeRpcClient,
  type ServiceRpcClient,
} from "@lootlog/rpc/client";
import {
  GatewayRpcGroup,
  type GatewayPresenceSnapshot,
} from "@lootlog/rpc/gateway";
import { TaggedError as TaggedErrorClass } from "effect/Schema";
import { Context, Effect, Layer, Schema } from "effect";
import { BotConfig } from "#src/config/bot-config";

export class CommandFailure extends TaggedErrorClass<
  CommandFailure,
  { readonly brand: unique symbol }
>()("CommandFailure", {
  reason: Schema.Literals([
    "not-linked",
    "reauthenticate",
    "forbidden",
    "not-found",
    "bad-request",
    "unavailable",
  ]),
}) {}

const FAILURE_REASON_BY_RPC_ERROR = new Map<string, CommandFailure["reason"]>([
  ["RpcUnauthorizedError", "reauthenticate"],
  ["RpcForbiddenError", "forbidden"],
  ["RpcNotFoundError", "not-found"],
  ["RpcBadRequestError", "bad-request"],
]);

const boundedCall = boundedRpcCall({ timeout: "2500 millis", retries: 1 });

const runRpc = <A, E extends { readonly _tag: string }>(
  call: () => Effect.Effect<A, E>,
): Effect.Effect<A, CommandFailure> =>
  boundedCall(call).pipe(
    Effect.mapError(
      (error) =>
        new CommandFailure({
          reason: FAILURE_REASON_BY_RPC_ERROR.get(error._tag) ?? "unavailable",
        }),
    ),
  );

type ApiClient = ServiceRpcClient<typeof ApiRpcGroup>;

type ApiPayload<Name extends keyof ApiClient> = Parameters<ApiClient[Name]>[0];

interface MemberApiClient {
  readonly listGuildEvents: Effect.Effect<
    ReadonlyArray<typeof RpcEventSummary.Type>,
    CommandFailure
  >;
  readonly getEventRanking: (
    eventId: string,
  ) => Effect.Effect<
    ReadonlyArray<typeof RpcEventRankingEntry.Type>,
    CommandFailure
  >;
  readonly getEventTimers: (
    eventId: string,
    world: string,
  ) => Effect.Effect<ReadonlyArray<typeof RpcEventTimer.Type>, CommandFailure>;
  readonly getEventWrapped: (
    eventId: string,
  ) => Effect.Effect<typeof RpcEventWrapped.Type, CommandFailure>;
  readonly getEventWrappedCard: (
    eventId: string,
  ) => Effect.Effect<Uint8Array, CommandFailure>;
  readonly listEventMaps: (
    eventId: string,
  ) => Effect.Effect<
    ReadonlyArray<typeof RpcEventHeroMaps.Type>,
    CommandFailure
  >;
  readonly selfAssignEventMap: (
    eventId: string,
    mapId: string,
  ) => Effect.Effect<typeof RpcSuccess.Type, CommandFailure>;
  readonly selfUnassignEventMap: (
    eventId: string,
    mapId: string,
  ) => Effect.Effect<typeof RpcSuccess.Type, CommandFailure>;
  readonly listGuildTimers: (
    world?: string,
  ) => Effect.Effect<ReadonlyArray<typeof RpcGuildTimer.Type>, CommandFailure>;
  readonly resetGuildTimer: (
    timerKey: string,
    world: string,
  ) => Effect.Effect<typeof RpcGuildTimer.Type, CommandFailure>;
  readonly deleteGuildTimer: (
    timerKey: string,
    world: string,
  ) => Effect.Effect<typeof RpcSuccess.Type, CommandFailure>;
  readonly getGuildKillStats: (
    params: Pick<ApiPayload<"getGuildKillStats">, "period" | "npcTypes">,
  ) => Effect.Effect<typeof RpcGuildKillStats.Type, CommandFailure>;
  readonly getGuildTopKilledNpcs: (
    params: Pick<
      ApiPayload<"getGuildTopKilledNpcs">,
      "limit" | "search" | "period"
    >,
  ) => Effect.Effect<typeof RpcTopKilledNpcs.Type, CommandFailure>;
  readonly getNpcKillers: (
    params: Pick<ApiPayload<"getNpcKillers">, "npcId" | "limit" | "period">,
  ) => Effect.Effect<typeof RpcNpcKillers.Type, CommandFailure>;
  readonly listGuildLoots: (
    params: Pick<
      ApiPayload<"listGuildLoots">,
      "limit" | "players" | "npcs" | "rarities" | "itemNames"
    >,
  ) => Effect.Effect<typeof RpcGuildLootPage.Type, CommandFailure>;
  readonly listGuildMembersSummary: Effect.Effect<
    ReadonlyArray<typeof RpcGuildMemberSummary.Type>,
    CommandFailure
  >;
  readonly getGuildMemberLootSummary: (
    params: Pick<ApiPayload<"getGuildMemberLootSummary">, "period">,
  ) => Effect.Effect<typeof RpcGuildMemberLootSummary.Type, CommandFailure>;
  readonly listUserReservations: (
    status?: ApiPayload<"listUserReservations">["status"],
  ) => Effect.Effect<typeof RpcReservationPage.Type, CommandFailure>;
  readonly listGuildReservationSpots: Effect.Effect<
    ReadonlyArray<typeof RpcReservationSpot.Type>,
    CommandFailure
  >;
  readonly createGuildReservation: (
    params: Pick<
      ApiPayload<"createGuildReservation">,
      "spotId" | "startsAt" | "endsAt" | "comment" | "reminderMinutesBefore"
    >,
  ) => Effect.Effect<typeof RpcReservation.Type, CommandFailure>;
  readonly deleteUserReservation: (
    reservationId: number,
  ) => Effect.Effect<typeof RpcSuccess.Type, CommandFailure>;
  readonly listGuildBingoBoards: Effect.Effect<
    typeof RpcBingoBoardList.Type,
    CommandFailure
  >;
  readonly getGuildBingoBoard: (
    boardId: string,
  ) => Effect.Effect<typeof RpcBingoBoardDetail.Type, CommandFailure>;
  readonly getGuildBingoBoardImage: (
    boardId: string,
  ) => Effect.Effect<Uint8Array, CommandFailure>;
  readonly updateBingoTileProgress: (params: {
    readonly boardId: string;
    readonly tileId: string;
    readonly memberId: number;
    readonly completed: boolean;
  }) => Effect.Effect<typeof RpcBingoBoardDetail.Type, CommandFailure>;
  readonly listGuildDocs: Effect.Effect<
    ReadonlyArray<typeof RpcGuildDocSummary.Type>,
    CommandFailure
  >;
  readonly getGuildDoc: (
    docId: string,
  ) => Effect.Effect<typeof RpcGuildDocDetail.Type, CommandFailure>;
  readonly listUserWatchedItems: Effect.Effect<
    ReadonlyArray<typeof RpcWatchedItem.Type>,
    CommandFailure
  >;
  readonly createUserWatchedItem: (params: {
    readonly itemId: number;
    readonly itemName: string;
    readonly world: string;
    readonly guildId?: string;
  }) => Effect.Effect<typeof RpcWatchedItem.Type, CommandFailure>;
  readonly deleteUserWatchedItem: (
    watchedItemId: number,
  ) => Effect.Effect<typeof RpcSuccess.Type, CommandFailure>;
  readonly listGuildRoles: Effect.Effect<
    ReadonlyArray<typeof RpcGuildRoleSummary.Type>,
    CommandFailure
  >;
  readonly listGuildNotificationTargets: Effect.Effect<
    ReadonlyArray<typeof RpcGuildNotificationTargetSummary.Type>,
    CommandFailure
  >;
  readonly getUserAbyssSummary: (params?: {
    readonly characterId?: string;
    readonly world?: string;
  }) => Effect.Effect<typeof RpcUserAbyssSummary.Type, CommandFailure>;
  readonly getUserRecentBattles: (params?: {
    readonly characterId?: string;
    readonly world?: string;
    readonly matchmaking?: boolean;
    readonly size?: number;
  }) => Effect.Effect<typeof RpcUserRecentBattles.Type, CommandFailure>;
  readonly getUserOpponentRecords: (params: {
    readonly search: string;
    readonly characterId?: string;
    readonly world?: string;
    readonly size?: number;
  }) => Effect.Effect<typeof RpcUserOpponentRecords.Type, CommandFailure>;
}

interface MemberGatewayClient {
  readonly getOrganizationPresence: Effect.Effect<
    GatewayPresenceSnapshot,
    CommandFailure
  >;
}

export interface MemberSession {
  readonly guildId: string;
  readonly memberId: number;
  readonly userId: string;
  readonly api: MemberApiClient;
  readonly gateway: MemberGatewayClient;
}

export interface LootlogClientValue {
  readonly member: (
    guildId: string,
    discordId: string,
  ) => Effect.Effect<MemberSession, CommandFailure>;
  readonly resolveMember: (
    guildId: string,
    discordId: string,
  ) => Effect.Effect<
    { readonly userId: string; readonly memberId: number },
    CommandFailure
  >;
  readonly catalog: {
    readonly searchItems: (params: {
      readonly search: string;
      readonly limit: number;
    }) => Effect.Effect<CatalogItemSearchResult, CommandFailure>;
  };
  readonly getGuildStatsCard: (
    guildId: string,
  ) => Effect.Effect<Uint8Array, CommandFailure>;
  readonly listLiveBoards: (
    input: ApiPayload<"listLiveBoards">,
  ) => Effect.Effect<readonly string[], CommandFailure>;
  readonly claimLiveBoard: (
    input: ApiPayload<"claimLiveBoard">,
  ) => Effect.Effect<typeof RpcClaimLiveBoardResult.Type, CommandFailure>;
  readonly finishLiveBoard: (
    input: ApiPayload<"finishLiveBoard">,
  ) => Effect.Effect<boolean, CommandFailure>;
}

export class LootlogClient extends Context.Service<
  LootlogClient,
  LootlogClientValue
>()("@lootlog/discord-bot/LootlogClient") {
  static readonly layer = Layer.effect(
    LootlogClient,
    Effect.gen(function* () {
      const config = yield* BotConfig;

      const apiRpc = yield* makeRpcClient(ApiRpcGroup, {
        ...config.rpc.api,
        spanPrefix: "discord-bot.api-rpc",
      });

      const gatewayRpc = yield* makeRpcClient(GatewayRpcGroup, {
        ...config.rpc.gateway,
        spanPrefix: "discord-bot.gateway-rpc",
      });

      const catalogRpc = yield* makeRpcClient(CatalogRpcGroup, {
        ...config.rpc.catalog,
        spanPrefix: "discord-bot.catalog-rpc",
      });

      const resolveMember = (guildId: string, discordId: string) =>
        runRpc(() => apiRpc.getMemberIdentity({ guildId, discordId })).pipe(
          Effect.catchIf(
            (failure) => failure.reason === "not-found",
            () => Effect.fail(new CommandFailure({ reason: "not-linked" })),
          ),
        );

      const member = Effect.fn("LootlogClient.member")(function* (
        guildId: string,
        discordId: string,
      ) {
        const { userId, memberId } = yield* resolveMember(guildId, discordId);

        const actor = { userId, discordId };
        const guildActor = { userId, discordId, guildId };

        return {
          guildId,
          memberId,
          userId,
          api: {
            listGuildEvents: runRpc(() => apiRpc.listGuildEvents(guildActor)),
            getEventRanking: (eventId) =>
              runRpc(() => apiRpc.getEventRanking({ ...guildActor, eventId })),
            getEventTimers: (eventId, world) =>
              runRpc(() =>
                apiRpc.getEventTimers({ ...guildActor, eventId, world }),
              ),
            getEventWrapped: (eventId) =>
              runRpc(() => apiRpc.getEventWrapped({ ...guildActor, eventId })),
            getEventWrappedCard: (eventId) =>
              runRpc(() =>
                apiRpc.getEventWrappedCard({ ...guildActor, eventId }),
              ),
            listEventMaps: (eventId) =>
              runRpc(() => apiRpc.listEventMaps({ ...guildActor, eventId })),
            selfAssignEventMap: (eventId, mapId) =>
              runRpc(() =>
                apiRpc.selfAssignEventMap({ ...guildActor, eventId, mapId }),
              ),
            selfUnassignEventMap: (eventId, mapId) =>
              runRpc(() =>
                apiRpc.selfUnassignEventMap({ ...guildActor, eventId, mapId }),
              ),
            listGuildTimers: (world) =>
              runRpc(() =>
                apiRpc.listGuildTimers(
                  world !== undefined ? { ...guildActor, world } : guildActor,
                ),
              ),
            resetGuildTimer: (timerKey, world) =>
              runRpc(() =>
                apiRpc.resetGuildTimer({ ...guildActor, timerKey, world }),
              ),
            deleteGuildTimer: (timerKey, world) =>
              runRpc(() =>
                apiRpc.deleteGuildTimer({ ...guildActor, timerKey, world }),
              ),
            getGuildKillStats: (params) =>
              runRpc(() =>
                apiRpc.getGuildKillStats({ ...guildActor, ...params }),
              ),
            getGuildTopKilledNpcs: (params) =>
              runRpc(() =>
                apiRpc.getGuildTopKilledNpcs({ ...guildActor, ...params }),
              ),
            getNpcKillers: (params) =>
              runRpc(() => apiRpc.getNpcKillers({ ...guildActor, ...params })),
            listGuildLoots: (params) =>
              runRpc(() => apiRpc.listGuildLoots({ ...guildActor, ...params })),
            listGuildMembersSummary: runRpc(() =>
              apiRpc.listGuildMembersSummary(guildActor),
            ),
            getGuildMemberLootSummary: (params) =>
              runRpc(() =>
                apiRpc.getGuildMemberLootSummary({ ...guildActor, ...params }),
              ),
            listUserReservations: (status) =>
              runRpc(() =>
                apiRpc.listUserReservations(
                  status !== undefined ? { ...actor, status } : actor,
                ),
              ),
            listGuildReservationSpots: runRpc(() =>
              apiRpc.listGuildReservationSpots(guildActor),
            ),
            createGuildReservation: (params) =>
              runRpc(() =>
                apiRpc.createGuildReservation({ ...guildActor, ...params }),
              ),
            deleteUserReservation: (reservationId) =>
              runRpc(() =>
                apiRpc.deleteUserReservation({ ...actor, reservationId }),
              ),
            listGuildBingoBoards: runRpc(() =>
              apiRpc.listGuildBingoBoards(guildActor),
            ),
            getGuildBingoBoard: (boardId) =>
              runRpc(() =>
                apiRpc.getGuildBingoBoard({ ...guildActor, boardId }),
              ),
            getGuildBingoBoardImage: (boardId) =>
              runRpc(() =>
                apiRpc.getGuildBingoBoardImage({ ...guildActor, boardId }),
              ),
            updateBingoTileProgress: (params) =>
              runRpc(() =>
                apiRpc.updateBingoTileProgress({ ...guildActor, ...params }),
              ),
            listGuildDocs: runRpc(() => apiRpc.listGuildDocs(guildActor)),
            getGuildDoc: (docId) =>
              runRpc(() => apiRpc.getGuildDoc({ ...guildActor, docId })),
            listUserWatchedItems: runRpc(() =>
              apiRpc.listUserWatchedItems(actor),
            ),
            createUserWatchedItem: (params) =>
              runRpc(() =>
                apiRpc.createUserWatchedItem({ ...actor, ...params }),
              ),
            deleteUserWatchedItem: (watchedItemId) =>
              runRpc(() =>
                apiRpc.deleteUserWatchedItem({ ...actor, watchedItemId }),
              ),
            listGuildRoles: runRpc(() => apiRpc.listGuildRoles(guildActor)),
            listGuildNotificationTargets: runRpc(() =>
              apiRpc.listGuildNotificationTargets(guildActor),
            ),
            getUserAbyssSummary: (params) =>
              runRpc(() => apiRpc.getUserAbyssSummary({ ...actor, ...params })),
            getUserRecentBattles: (params) =>
              runRpc(() =>
                apiRpc.getUserRecentBattles({ ...actor, ...params }),
              ),
            getUserOpponentRecords: (params) =>
              runRpc(() =>
                apiRpc.getUserOpponentRecords({ ...actor, ...params }),
              ),
          },
          gateway: {
            getOrganizationPresence: runRpc(() =>
              gatewayRpc.getOrganizationPresence({
                userId,
                discordId,
                organizationId: guildId,
              }),
            ),
          },
        } satisfies MemberSession;
      });

      return LootlogClient.of({
        member,
        resolveMember,
        catalog: {
          searchItems: (params) => runRpc(() => catalogRpc.searchItems(params)),
        },
        getGuildStatsCard: (guildId) =>
          runRpc(() => apiRpc.getGuildStatsCard({ guildId })),
        listLiveBoards: (input) => runRpc(() => apiRpc.listLiveBoards(input)),
        claimLiveBoard: (input) => runRpc(() => apiRpc.claimLiveBoard(input)),
        finishLiveBoard: (input) => runRpc(() => apiRpc.finishLiveBoard(input)),
      });
    }),
  );
}

export const memberSession = (invocation: {
  readonly guildId: string;
  readonly discordId: string;
}) =>
  Effect.flatMap(LootlogClient, (client) =>
    client.member(invocation.guildId, invocation.discordId),
  );
