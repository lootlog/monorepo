import { ApiRpcGroup } from "@lootlog/rpc/api";
import { CatalogRpcGroup } from "@lootlog/rpc/catalog";
import {
  boundedRpcCall,
  makeRpcClient,
  type ServiceRpcClient,
} from "@lootlog/rpc/client";
import { GatewayRpcGroup } from "@lootlog/rpc/gateway";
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

const commandRpc = (retries: number) => {
  const boundedCall = boundedRpcCall({ timeout: "2500 millis", retries });

  return <A, E extends { readonly _tag: string }>(
    call: () => Effect.Effect<A, E>,
  ): Effect.Effect<A, CommandFailure> =>
    boundedCall(call).pipe(
      Effect.mapError(
        (error) =>
          new CommandFailure({
            reason:
              FAILURE_REASON_BY_RPC_ERROR.get(error._tag) ?? "unavailable",
          }),
      ),
    );
};

const retryable = commandRpc(1);

const write = commandRpc(0);

type ApiClient = ServiceRpcClient<typeof ApiRpcGroup>;

type ApiPayload<Name extends keyof ApiClient> = Parameters<ApiClient[Name]>[0];

type GuildParams<Name extends keyof ApiClient> = Omit<
  ApiPayload<Name>,
  "guildId" | "discordId" | "userId"
>;

type UserParams<Name extends keyof ApiClient> = Omit<
  ApiPayload<Name>,
  "discordId" | "userId"
>;

const makeClient = Effect.gen(function* () {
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
    retryable(() => apiRpc.getMemberIdentity({ guildId, discordId })).pipe(
      Effect.catchIf(
        (failure) => failure.reason === "not-found",
        () => Effect.fail(new CommandFailure({ reason: "not-linked" })),
      ),
    );

  const member = Effect.fn("LootlogClient.member")(function* (
    guildId: string,
    discordId: string,
  ) {
    const { userId, memberId, reservationTimeGranularityMinutes } =
      yield* resolveMember(guildId, discordId);

    const actor = { userId, discordId };
    const guildActor = { userId, discordId, guildId };

    return {
      guildId,
      memberId,
      reservationTimeGranularityMinutes,
      userId,
      api: {
        listGuildEvents: retryable(() => apiRpc.listGuildEvents(guildActor)),
        getEventRanking: (
          eventId: string,
          period?: { from: string; to: string },
        ) =>
          retryable(() =>
            apiRpc.getEventRanking({ ...guildActor, eventId, ...period }),
          ),
        getEventTimers: (eventId: string) =>
          retryable(() => apiRpc.getEventTimers({ ...guildActor, eventId })),
        getEventAnalytics: (eventId: string) =>
          retryable(() => apiRpc.getEventAnalytics({ ...guildActor, eventId })),
        listEventActions: (eventId: string) =>
          retryable(() => apiRpc.listEventActions({ ...guildActor, eventId })),
        listEventMaps: (eventId: string) =>
          retryable(() => apiRpc.listEventMaps({ ...guildActor, eventId })),
        selfAssignEventMap: (eventId: string, mapId: string) =>
          write(() =>
            apiRpc.selfAssignEventMap({ ...guildActor, eventId, mapId }),
          ),
        selfUnassignEventMap: (eventId: string, mapId: string) =>
          write(() =>
            apiRpc.selfUnassignEventMap({ ...guildActor, eventId, mapId }),
          ),
        listGuildTimers: (world?: string) =>
          retryable(() =>
            apiRpc.listGuildTimers(
              world !== undefined ? { ...guildActor, world } : guildActor,
            ),
          ),
        resetGuildTimer: (timerKey: string, world: string) =>
          write(() =>
            apiRpc.resetGuildTimer({ ...guildActor, timerKey, world }),
          ),
        deleteGuildTimer: (timerKey: string, world: string) =>
          write(() =>
            apiRpc.deleteGuildTimer({ ...guildActor, timerKey, world }),
          ),
        getGuildKillStats: (params: GuildParams<"getGuildKillStats">) =>
          retryable(() =>
            apiRpc.getGuildKillStats({ ...params, ...guildActor }),
          ),
        getGuildTopKilledNpcs: (params: GuildParams<"getGuildTopKilledNpcs">) =>
          retryable(() =>
            apiRpc.getGuildTopKilledNpcs({ ...params, ...guildActor }),
          ),
        getNpcKillers: (params: GuildParams<"getNpcKillers">) =>
          retryable(() => apiRpc.getNpcKillers({ ...params, ...guildActor })),
        listGuildLoots: (params: GuildParams<"listGuildLoots">) =>
          retryable(() => apiRpc.listGuildLoots({ ...params, ...guildActor })),
        listGuildMembersSummary: retryable(() =>
          apiRpc.listGuildMembersSummary(guildActor),
        ),
        getGuildMemberLootSummary: (
          params: GuildParams<"getGuildMemberLootSummary">,
        ) =>
          retryable(() =>
            apiRpc.getGuildMemberLootSummary({ ...params, ...guildActor }),
          ),
        listUserReservations: (
          status?: ApiPayload<"listUserReservations">["status"],
        ) =>
          retryable(() =>
            apiRpc.listUserReservations(
              status !== undefined ? { ...actor, status } : actor,
            ),
          ),
        listGuildReservationSpots: retryable(() =>
          apiRpc.listGuildReservationSpots(guildActor),
        ),
        createGuildReservation: (
          params: GuildParams<"createGuildReservation">,
        ) =>
          write(() =>
            apiRpc.createGuildReservation({ ...params, ...guildActor }),
          ),
        deleteUserReservation: (reservationId: number) =>
          write(() =>
            apiRpc.deleteUserReservation({ ...actor, reservationId }),
          ),
        listGuildBingoBoards: retryable(() =>
          apiRpc.listGuildBingoBoards(guildActor),
        ),
        getGuildBingoBoard: (boardId: string) =>
          retryable(() =>
            apiRpc.getGuildBingoBoard({ ...guildActor, boardId }),
          ),
        getGuildBingoBoardImage: (boardId: string) =>
          retryable(() =>
            apiRpc.getGuildBingoBoardImage({ ...guildActor, boardId }),
          ),
        updateBingoTileProgress: (
          params: GuildParams<"updateBingoTileProgress">,
        ) =>
          write(() =>
            apiRpc.updateBingoTileProgress({ ...params, ...guildActor }),
          ),
        listGuildDocs: retryable(() => apiRpc.listGuildDocs(guildActor)),
        getGuildDoc: (docId: string) =>
          retryable(() => apiRpc.getGuildDoc({ ...guildActor, docId })),
        listUserWatchedItems: retryable(() =>
          apiRpc.listUserWatchedItems(actor),
        ),
        createUserWatchedItem: (params: UserParams<"createUserWatchedItem">) =>
          write(() => apiRpc.createUserWatchedItem({ ...params, ...actor })),
        deleteUserWatchedItem: (watchedItemId: number) =>
          write(() =>
            apiRpc.deleteUserWatchedItem({ ...actor, watchedItemId }),
          ),
        listGuildRoles: retryable(() => apiRpc.listGuildRoles(guildActor)),
        listGuildNotificationTargets: retryable(() =>
          apiRpc.listGuildNotificationTargets(guildActor),
        ),
        getUserAbyssSummary: (params?: UserParams<"getUserAbyssSummary">) =>
          retryable(() => apiRpc.getUserAbyssSummary({ ...params, ...actor })),
        getUserRecentBattles: (params?: UserParams<"getUserRecentBattles">) =>
          retryable(() => apiRpc.getUserRecentBattles({ ...params, ...actor })),
        getUserOpponentRecords: (
          params: UserParams<"getUserOpponentRecords">,
        ) =>
          retryable(() =>
            apiRpc.getUserOpponentRecords({ ...params, ...actor }),
          ),
      },
      gateway: {
        getOrganizationPresence: retryable(() =>
          gatewayRpc.getOrganizationPresence({
            userId,
            discordId,
            organizationId: guildId,
          }),
        ),
      },
    };
  });

  return {
    member,
    resolveMember,
    catalog: {
      searchItems: (params: Parameters<typeof catalogRpc.searchItems>[0]) =>
        retryable(() => catalogRpc.searchItems(params)),
    },
    getGuildStatsCard: (guildId: string) =>
      retryable(() => apiRpc.getGuildStatsCard({ guildId })),
    claimDiscordDelivery: (input: ApiPayload<"claimDiscordDelivery">) =>
      write(() => apiRpc.claimDiscordDelivery(input)),
    listLiveBoards: (input: ApiPayload<"listLiveBoards">) =>
      retryable(() => apiRpc.listLiveBoards(input)),
    claimLiveBoard: (input: ApiPayload<"claimLiveBoard">) =>
      write(() => apiRpc.claimLiveBoard(input)),
    finishLiveBoard: (input: ApiPayload<"finishLiveBoard">) =>
      retryable(() => apiRpc.finishLiveBoard(input)),
  };
});

export class LootlogClient extends Context.Service<
  LootlogClient,
  Effect.Success<typeof makeClient>
>()("@lootlog/discord-bot/LootlogClient") {
  static readonly layer = Layer.effect(LootlogClient, makeClient);
}

export type MemberSession = Effect.Success<
  ReturnType<LootlogClient["Service"]["member"]>
>;

export const memberSession = (invocation: {
  readonly guildId: string;
  readonly discordId: string;
}) =>
  Effect.flatMap(LootlogClient, (client) =>
    client.member(invocation.guildId, invocation.discordId),
  );
