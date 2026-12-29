import { Effect, Layer, Redacted } from "effect";
import { FetchHttpClient, HttpRouter, HttpServer } from "effect/http";
import type { Rpc, RpcGroup } from "effect/rpc";
import type { CallerTokens, RpcService, RpcUpstream } from "./callers.js";
import { serviceRpcRoutes } from "./server.js";

export const TEST_RPC_TOKEN = Redacted.make("test-rpc-token");

export const testRpcUpstream = {
  url: "http://rpc.test",
  token: TEST_RPC_TOKEN,
} satisfies RpcUpstream;

const unused = () => Effect.die("unused");

export const unusedApiRpcHandlers = {
  getUserGuildPermissions: unused,
  getGuildByIdOrVanityUrl: unused,
  getMemberIdentity: unused,
  getUserLimits: unused,
  getUserAccessibleGuilds: unused,
  listGuildEvents: unused,
  getEventRanking: unused,
  getEventTimers: unused,
  getEventAnalytics: unused,
  listEventActions: unused,
  listGuildTimers: unused,
  getGuildKillStats: unused,
  getGuildTopKilledNpcs: unused,
  getNpcKillers: unused,
  listGuildLoots: unused,
  listGuildMembersSummary: unused,
  getGuildMemberLootSummary: unused,
  listUserReservations: unused,
  listGuildReservationSpots: unused,
  getGuildStatsCard: unused,
  listGuildBingoBoards: unused,
  getGuildBingoBoard: unused,
  listGuildDocs: unused,
  getGuildDoc: unused,
  listUserWatchedItems: unused,
  createUserWatchedItem: unused,
  deleteUserWatchedItem: unused,
  listGuildRoles: unused,
  listGuildNotificationTargets: unused,
  getGuildBingoBoardImage: unused,
  updateBingoTileProgress: unused,
  createGuildReservation: unused,
  deleteUserReservation: unused,
  resetGuildTimer: unused,
  deleteGuildTimer: unused,
  listEventMaps: unused,
  selfAssignEventMap: unused,
  selfUnassignEventMap: unused,
  getUserAbyssSummary: unused,
  getUserRecentBattles: unused,
  getUserOpponentRecords: unused,
  listLiveBoards: unused,
  claimDiscordDelivery: unused,
  claimLiveBoard: unused,
  finishLiveBoard: unused,
};

export const makeRpcTestHttpClient = <Rpcs extends Rpc.Any, E>(
  group: RpcGroup.RpcGroup<Rpcs>,
  handlers: Layer.Layer<Rpc.ToHandler<Rpcs>, E, never>,
  callers: ReadonlyArray<RpcService>,
) =>
  Layer.unwrap(
    Effect.acquireRelease(
      Effect.sync(() =>
        HttpRouter.toWebHandler(
          Layer.mergeAll(
            // SAFETY: test RPC groups in this repo declare no request services beyond CallerAuth, which serviceRpcRoutes provides, so the only remaining requirement is HttpRouter.
            serviceRpcRoutes({
              group,
              handlers,
              callerTokens: Object.fromEntries(
                callers.map((caller) => [caller, TEST_RPC_TOKEN]),
              ) satisfies CallerTokens,
              spanPrefix: "test.rpc",
            }) as Layer.Layer<never, E, HttpRouter.HttpRouter>,
            HttpServer.layerServices,
          ),
          { disableLogger: true },
        ),
      ),
      (web) => Effect.promise(() => web.dispose()),
    ).pipe(
      Effect.map((web) =>
        FetchHttpClient.layer.pipe(
          Layer.provide(
            Layer.succeed(
              FetchHttpClient.Fetch,
              Object.assign(
                (input: string | URL | Request, init?: RequestInit) =>
                  web.handler(new Request(input, init)),
                { preconnect: () => {} },
              ),
            ),
          ),
        ),
      ),
    ),
  );
