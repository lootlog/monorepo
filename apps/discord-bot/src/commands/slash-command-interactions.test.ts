import { ApiRpcGroup } from "@lootlog/rpc/api";
import { CatalogRpcGroup } from "@lootlog/rpc/catalog";
import {
  RpcForbiddenError,
  RpcNotFoundError,
  RpcUnauthorizedError,
  RpcUnavailableError,
} from "@lootlog/rpc/errors";
import { GatewayRpcGroup } from "@lootlog/rpc/gateway";
import { serviceRpcRoutes } from "@lootlog/rpc/server";
import { TEST_RPC_TOKEN } from "@lootlog/rpc/testing";
import { RuntimeEnvironment } from "@lootlog/schema/runtime-environment";
import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  setSystemTime,
  spyOn,
  mock,
} from "bun:test";
import {
  Client,
  ChannelType,
  Events,
  MessageFlags,
  DiscordAPIError,
} from "discord.js";
import { makeLiveBoards } from "#src/bot/live-boards.service";
import { Effect, Layer, Redacted } from "effect";
import type { RpcGroup } from "effect/rpc";
import { FetchHttpClient, HttpRouter, HttpServer } from "effect/http";
import { BotConfig } from "#src/config/bot-config";
import { COMMAND_TEXT, FAILURE_MESSAGES } from "./command-messages.js";
import { LootlogClient } from "./lootlog-client.js";
import type { CommandInvocation, CommandReply } from "./slash-command.js";
import {
  registerSlashCommands,
  answerCommand,
  answerComponent,
  answerUserContext,
} from "./slash-command-interactions.js";

const fixedNow = new Date("2026-12-01T12:00:00.000Z");

beforeEach(() => setSystemTime(fixedNow));

afterEach(() => setSystemTime());

const guildId = "guild-1";

const discordId = "discord-1";

const unused = () => Effect.die("unused");

let rpcCalls: Array<{ readonly method: string; readonly payload: unknown }> =
  [];

type PureHandlers<T> = {
  [K in keyof T]: T[K] extends (payload: infer P, options: infer O) => infer Ret
    ? (
        payload: P,
        options: O,
      ) => Extract<Ret, Effect.Effect<unknown, unknown, never>> extends never
        ? Ret extends Effect.Effect<infer A, infer E, infer _R>
          ? Effect.Effect<A, E>
          : never
        : Extract<Ret, Effect.Effect<unknown, unknown, never>>
    : T[K];
};

type ApiHandlers = PureHandlers<
  RpcGroup.HandlersFrom<RpcGroup.Rpcs<typeof ApiRpcGroup>>
>;

type GatewayHandlers = PureHandlers<
  RpcGroup.HandlersFrom<RpcGroup.Rpcs<typeof GatewayRpcGroup>>
>;

let rpcOverrides: Partial<ApiHandlers & GatewayHandlers> = {};

const record =
  <P, O, R>(
    method: string,
    fallback: (payload: P, options: O) => R,
    override: () => ((payload: P, options: O) => R) | undefined,
  ) =>
  (payload: P, options: O) => {
    rpcCalls.push({ method, payload });
    const handler = override();

    return handler ? handler(payload, options) : fallback(payload, options);
  };

const apiWeb = HttpRouter.toWebHandler(
  Layer.mergeAll(
    serviceRpcRoutes({
      group: ApiRpcGroup,
      callerTokens: { "discord-bot": TEST_RPC_TOKEN },
      spanPrefix: "test.rpc",
      handlers: ApiRpcGroup.toLayer({
        getUserGuildPermissions: unused,
        claimDiscordDelivery: unused,
        getGuildByIdOrVanityUrl: unused,
        getUserAccessibleGuilds: unused,
        getUserLimits: unused,
        getEventTimers: record(
          "api.getEventTimers",
          () => Effect.fail(new RpcNotFoundError()),
          () => rpcOverrides.getEventTimers,
        ),
        getGuildTopKilledNpcs: unused,
        listUserReservations: unused,
        listGuildReservationSpots: unused,
        listGuildBingoBoards: record(
          "api.listGuildBingoBoards",
          () => Effect.fail(new RpcNotFoundError()),
          () => rpcOverrides.listGuildBingoBoards,
        ),
        getGuildBingoBoard: record(
          "api.getGuildBingoBoard",
          () => Effect.fail(new RpcNotFoundError()),
          () => rpcOverrides.getGuildBingoBoard,
        ),
        getGuildStatsCard: record(
          "api.getGuildStatsCard",
          () => Effect.fail(new RpcNotFoundError()),
          () => rpcOverrides.getGuildStatsCard,
        ),
        getMemberIdentity: record(
          "api.getMemberIdentity",
          () => Effect.fail(new RpcNotFoundError()),
          () => rpcOverrides.getMemberIdentity,
        ),
        getGuildKillStats: record(
          "api.getGuildKillStats",
          () => Effect.fail(new RpcNotFoundError()),
          () => rpcOverrides.getGuildKillStats,
        ),
        getNpcKillers: record(
          "api.getNpcKillers",
          () => Effect.fail(new RpcNotFoundError()),
          () => rpcOverrides.getNpcKillers,
        ),
        listGuildEvents: record(
          "api.listGuildEvents",
          () => Effect.fail(new RpcNotFoundError()),
          () => rpcOverrides.listGuildEvents,
        ),
        getEventRanking: record(
          "api.getEventRanking",
          () => Effect.fail(new RpcNotFoundError()),
          () => rpcOverrides.getEventRanking,
        ),
        getEventAnalytics: record(
          "api.getEventAnalytics",
          () => Effect.fail(new RpcNotFoundError()),
          () => rpcOverrides.getEventAnalytics,
        ),
        listGuildTimers: record(
          "api.listGuildTimers",
          () => Effect.fail(new RpcNotFoundError()),
          () => rpcOverrides.listGuildTimers,
        ),
        listGuildLoots: record(
          "api.listGuildLoots",
          () => Effect.fail(new RpcNotFoundError()),
          () => rpcOverrides.listGuildLoots,
        ),
        listGuildMembersSummary: record(
          "api.listGuildMembersSummary",
          () => Effect.fail(new RpcNotFoundError()),
          () => rpcOverrides.listGuildMembersSummary,
        ),
        getGuildMemberLootSummary: record(
          "api.getGuildMemberLootSummary",
          () => Effect.fail(new RpcNotFoundError()),
          () => rpcOverrides.getGuildMemberLootSummary,
        ),
        listGuildDocs: record(
          "api.listGuildDocs",
          () => Effect.fail(new RpcNotFoundError()),
          () => rpcOverrides.listGuildDocs,
        ),
        getGuildDoc: record(
          "api.getGuildDoc",
          () => Effect.fail(new RpcNotFoundError()),
          () => rpcOverrides.getGuildDoc,
        ),
        listUserWatchedItems: record(
          "api.listUserWatchedItems",
          () => Effect.fail(new RpcNotFoundError()),
          () => rpcOverrides.listUserWatchedItems,
        ),
        createUserWatchedItem: record(
          "api.createUserWatchedItem",
          () => Effect.fail(new RpcNotFoundError()),
          () => rpcOverrides.createUserWatchedItem,
        ),
        deleteUserWatchedItem: record(
          "api.deleteUserWatchedItem",
          () => Effect.fail(new RpcNotFoundError()),
          () => rpcOverrides.deleteUserWatchedItem,
        ),
        listGuildRoles: record(
          "api.listGuildRoles",
          () => Effect.fail(new RpcNotFoundError()),
          () => rpcOverrides.listGuildRoles,
        ),
        listGuildNotificationTargets: record(
          "api.listGuildNotificationTargets",
          () => Effect.fail(new RpcNotFoundError()),
          () => rpcOverrides.listGuildNotificationTargets,
        ),
        getGuildBingoBoardImage: record(
          "api.getGuildBingoBoardImage",
          () => Effect.fail(new RpcNotFoundError()),
          () => rpcOverrides.getGuildBingoBoardImage,
        ),
        updateBingoTileProgress: record(
          "api.updateBingoTileProgress",
          () => Effect.fail(new RpcNotFoundError()),
          () => rpcOverrides.updateBingoTileProgress,
        ),
        createGuildReservation: record(
          "api.createGuildReservation",
          () => Effect.fail(new RpcNotFoundError()),
          () => rpcOverrides.createGuildReservation,
        ),
        deleteUserReservation: record(
          "api.deleteUserReservation",
          () => Effect.fail(new RpcNotFoundError()),
          () => rpcOverrides.deleteUserReservation,
        ),
        resetGuildTimer: record(
          "api.resetGuildTimer",
          () => Effect.fail(new RpcNotFoundError()),
          () => rpcOverrides.resetGuildTimer,
        ),
        deleteGuildTimer: record(
          "api.deleteGuildTimer",
          () => Effect.fail(new RpcNotFoundError()),
          () => rpcOverrides.deleteGuildTimer,
        ),
        listEventActions: record(
          "api.listEventActions",
          () => Effect.fail(new RpcNotFoundError()),
          () => rpcOverrides.listEventActions,
        ),
        listEventMaps: record(
          "api.listEventMaps",
          () => Effect.fail(new RpcNotFoundError()),
          () => rpcOverrides.listEventMaps,
        ),
        selfAssignEventMap: record(
          "api.selfAssignEventMap",
          () => Effect.fail(new RpcNotFoundError()),
          () => rpcOverrides.selfAssignEventMap,
        ),
        selfUnassignEventMap: record(
          "api.selfUnassignEventMap",
          () => Effect.fail(new RpcNotFoundError()),
          () => rpcOverrides.selfUnassignEventMap,
        ),
        getUserAbyssSummary: record(
          "api.getUserAbyssSummary",
          () => Effect.fail(new RpcNotFoundError()),
          () => rpcOverrides.getUserAbyssSummary,
        ),
        getUserRecentBattles: record(
          "api.getUserRecentBattles",
          () => Effect.fail(new RpcNotFoundError()),
          () => rpcOverrides.getUserRecentBattles,
        ),
        getUserOpponentRecords: record(
          "api.getUserOpponentRecords",
          () => Effect.fail(new RpcNotFoundError()),
          () => rpcOverrides.getUserOpponentRecords,
        ),
        listLiveBoards: record(
          "api.listLiveBoards",
          unused,
          () => rpcOverrides.listLiveBoards,
        ),
        claimLiveBoard: record(
          "api.claimLiveBoard",
          unused,
          () => rpcOverrides.claimLiveBoard,
        ),
        finishLiveBoard: record(
          "api.finishLiveBoard",
          unused,
          () => rpcOverrides.finishLiveBoard,
        ),
      }),
    }),
    HttpServer.layerServices,
  ),
  { disableLogger: true },
);

const gatewayWeb = HttpRouter.toWebHandler(
  Layer.mergeAll(
    serviceRpcRoutes({
      group: GatewayRpcGroup,
      callerTokens: { "discord-bot": TEST_RPC_TOKEN },
      spanPrefix: "test.rpc",
      handlers: GatewayRpcGroup.toLayer({
        getOrganizationPresence: record(
          "gateway.getOrganizationPresence",
          () => Effect.fail(new RpcUnavailableError()),
          () => rpcOverrides.getOrganizationPresence,
        ),
      }),
    }),
    HttpServer.layerServices,
  ),
  { disableLogger: true },
);

const catalogWeb = HttpRouter.toWebHandler(
  Layer.mergeAll(
    serviceRpcRoutes({
      group: CatalogRpcGroup,
      callerTokens: { "discord-bot": TEST_RPC_TOKEN },
      spanPrefix: "test.rpc",
      handlers: CatalogRpcGroup.toLayer({
        searchItems: () => Effect.succeed({ hits: [] }),
      }),
    }),
    HttpServer.layerServices,
  ),
  { disableLogger: true },
);

afterAll(async () => {
  await Promise.all([
    apiWeb.dispose(),
    gatewayWeb.dispose(),
    catalogWeb.dispose(),
  ]);
});

const fetchBoundary: typeof globalThis.fetch = Object.assign(
  async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    const url = new URL(request.url);

    if (url.host === "api.test") return apiWeb.handler(request);

    if (url.host === "gateway.test") return gatewayWeb.handler(request);

    if (url.host === "catalog.test") return catalogWeb.handler(request);

    return new Response(null, { status: 404 });
  },
  { preconnect: globalThis.fetch.preconnect },
);

const services = LootlogClient.layer.pipe(
  Layer.provideMerge(
    Layer.succeed(
      BotConfig,
      BotConfig.of({
        environment: RuntimeEnvironment.DEV,
        port: 0,
        rpc: {
          port: 0,
          callerTokens: {},
          api: { url: "http://api.test", token: TEST_RPC_TOKEN },
          catalog: { url: "http://catalog.test", token: TEST_RPC_TOKEN },
          gateway: { url: "http://gateway.test", token: TEST_RPC_TOKEN },
        },
        serviceName: "discord-bot",
        serviceNamespace: "test",
        discordBotToken: Redacted.make("token"),
        rabbitmqUri: Redacted.make("amqp://test"),
        webAppUrl: "https://lootlog.test",
      }),
    ),
  ),
  Layer.provide(
    FetchHttpClient.layer.pipe(
      Layer.provide(Layer.succeed(FetchHttpClient.Fetch, fetchBoundary)),
    ),
  ),
);

const invoke = (
  commandName: string,
  options: {
    readonly subcommand?: string;
    readonly strings?: Readonly<Record<string, string>>;
    readonly booleans?: Readonly<Record<string, boolean>>;
    readonly displayNames?: Readonly<Record<string, string>>;
    readonly currentMembers?: readonly string[];
    readonly users?: Readonly<Record<string, string>>;
  } = {},
): Promise<CommandReply> => {
  const invocation: CommandInvocation = {
    fetchMembers: (ids) =>
      Effect.succeed(
        new Map(
          ids
            .filter((id) => options.currentMembers?.includes(id) ?? true)
            .map(
              (id) =>
                [
                  id,
                  {
                    displayName: options.displayNames?.[id] ?? id,
                    username: id,
                    avatarUrl: "https://cdn.discordapp.com/embed/avatars/0.png",
                  },
                ] as const,
            ),
        ),
      ),
    guildId,
    discordId,
    appPermissions: 0n,
    options: {
      subcommand: options.subcommand ?? null,
      string: (name) => options.strings?.[name] ?? null,
      boolean: (name) => options.booleans?.[name] ?? null,
      user: (name) => options.users?.[name] ?? null,
    },
  };

  return Effect.runPromise(
    answerCommand(commandName, invocation).pipe(Effect.provide(services)),
  );
};

const at = (minutes: number) =>
  new Date(fixedNow.getTime() + minutes * 60_000).toISOString();

const timer = (name: string, from: number, until: number) => ({
  timerKey: `1:${name}`,
  world: "Aldous",
  minSpawnTime: at(from),
  maxSpawnTime: at(until),
  wasReset: false,
  npc: { name, lvl: 100, type: "ELITE2", location: "Mapa", icon: null },
});

const linkedMember = () => Effect.succeed({ userId: "user-1", memberId: 1 });

const description = (reply: CommandReply) =>
  reply.embeds?.[0]?.toJSON().description ?? "";

beforeEach(() => {
  rpcCalls = [];
  rpcOverrides = {};
});

describe("slash commands", () => {
  it("reads the invoking Member's own Organization with that Member's identity", async () => {
    rpcOverrides = {
      getMemberIdentity: linkedMember,
      getGuildKillStats: () =>
        Effect.succeed({
          overview: { guildUniqueKills: 3 },
          memberRanking: [
            {
              member: { name: "Aria", userId: "discord-2" },
              totalParticipations: 2,
              participationsByType: { ELITE2: 2 },
            },
            {
              member: { name: "Borys", userId: "discord-3" },
              totalParticipations: 1,
              participationsByType: { ELITE2: 1 },
            },
          ],
        }),
    };

    const reply = await invoke("ranking", {
      strings: { typ: "ELITE2", okres: "7d" },
    });

    const statsCall = rpcCalls.find(
      ({ method }) => method === "api.getGuildKillStats",
    );

    expect(rpcCalls[0]?.method).toBe("api.getMemberIdentity");
    expect(statsCall?.payload).toEqual({
      userId: "user-1",
      discordId,
      guildId,
      npcTypes: ["ELITE2"],
      period: "7d",
    });
    expect(description(reply).indexOf("Aria")).toBeLessThan(
      description(reply).indexOf("Borys"),
    );
  });

  it("adds the invoker below the top of the ranking with their real position", async () => {
    const memberRanking = Array.from({ length: 20 }, (_, index) => ({
      member: {
        name: index === 17 ? "Invoker" : `Member ${index + 1}`,
        userId: index === 17 ? discordId : `discord-other-${index}`,
      },
      totalParticipations: 20 - index,
      participationsByType: {},
    }));

    rpcOverrides = {
      getMemberIdentity: linkedMember,
      getGuildKillStats: () =>
        Effect.succeed({ overview: { guildUniqueKills: 20 }, memberRanking }),
    };

    const lines = description(
      await invoke("ranking", { strings: { typ: "ELITE2" } }),
    ).split("\n");

    expect(lines).toHaveLength(17);
    expect(lines[15]).toBe("…");
    expect(lines[16]).toContain("`18.`");
    expect(lines[16]).toContain(`<@${discordId}>`);
    expect(lines.join("\n")).not.toContain("Member 16");
  });

  it("does not claim the invoker never killed an NPC when the killers page is cut", async () => {
    const killers = (count: number) =>
      Array.from({ length: count }, (_, index) => ({
        member: {
          name: `Member ${index + 1}`,
          userId: `discord-other-${index}`,
        },
        participationCount: 1,
      }));

    const npcReply = async (count: number) => {
      rpcOverrides = {
        getMemberIdentity: linkedMember,
        getNpcKillers: () =>
          Effect.succeed({
            npc: {
              npcName: "Heros",
              npcType: "HERO",
              npcLvl: 100,
              npcIcon: null,
              uniqueGuildKills: count,
              totalMemberParticipations: count,
            },
            killers: killers(count),
          }),
      };

      const reply = await invoke("npc", { strings: { nazwa: "7" } });

      return (reply.embeds?.[0]?.toJSON().fields ?? [])
        .map(({ value }) => value)
        .join("\n");
    };

    expect(await npcReply(100)).not.toContain(COMMAND_TEXT.npc.ownMissing);
    expect(await npcReply(3)).toContain(COMMAND_TEXT.npc.ownMissing);
  });

  const eventForViewer = {
    id: "event-1",
    name: "Event",
    world: "Aldous",
    active: true,
    startsAt: null,
    endsAt: null,
    createdAt: fixedNow.toISOString(),
    heroNpcs: [{ id: "unbound", npcId: null, npcName: "Tytan", npcLvl: null }],
    rankingPeriod: "WEEKLY" as const,
  };

  it("keeps a legacy public event command private and resolves a timer by target before NPC binding", async () => {
    rpcOverrides = {
      getMemberIdentity: linkedMember,
      listGuildEvents: () => Effect.succeed([eventForViewer]),
      getEventTimers: () =>
        Effect.succeed([
          {
            heroId: "unbound",
            npcId: 937,
            minSpawnTime: at(-15),
            maxSpawnTime: at(15),
          },
        ]),
    };
    const client = new Client({ intents: [] });

    try {
      const completed = Promise.withResolvers<void>();
      registerSlashCommands(client, (effect) => {
        void Effect.runPromise(effect.pipe(Effect.provide(services))).then(
          completed.resolve,
          completed.reject,
        );
      });
      const deferReply = mock(async () => undefined);
      const editReply = mock(async () => undefined);

      for (const listener of client.listeners(Events.InteractionCreate)) {
        listener({
          inGuild: () => true,
          isChatInputCommand: () => true,
          commandName: "event",
          guildId,
          channelId: "chan-1",
          user: { id: discordId },
          appPermissions: { bitfield: 0n },
          memberPermissions: { bitfield: 0n },
          options: {
            getBoolean: () => true,
            getString: () => null,
            getSubcommand: () => "status",
          },
          deferReply,
          editReply,
        });
      }

      await completed.promise;
      expect(deferReply).toHaveBeenCalledWith({
        flags: MessageFlags.Ephemeral,
      });
      expect(JSON.stringify(editReply.mock.calls)).toContain("🟢 **Tytan**");
    } finally {
      await client.destroy();
    }
  });

  it("groups current alerts without counting automated maps, expired relief or a repeated review", async () => {
    const map = {
      id: "west",
      mapName: "West",
      mapId: 8,
      assignedMembers: [],
      reliefUntil: [at(-10)],
    };

    const hero = {
      heroId: "unbound",
      npcName: "Tytan",
      npcLvl: null,
      maps: [map, { ...map, id: "east", mapId: 9, reliefUntil: [at(10)] }],
    };

    const timer = {
      heroId: "unbound",
      npcId: 123,
      minSpawnTime: at(-15),
      maxSpawnTime: at(15),
      reviews: [{ id: "old" }],
    };

    rpcOverrides = {
      getMemberIdentity: linkedMember,
      listGuildEvents: () => Effect.succeed([eventForViewer]),
      getEventTimers: () =>
        Effect.succeed([timer, { ...timer, heroId: "automatic" }]),
      listEventMaps: () =>
        Effect.succeed([
          hero,
          { ...hero, heroId: "automatic", guardMode: "AUTOMATIC" as const },
        ]),
    };
    const result = await invoke("event", { subcommand: "alerty" });
    expect(result.embeds?.[0]?.toJSON().description).toBe(
      COMMAND_TEXT.events.groupCounts(2, 1, 2, 1),
    );
  });
  it("groups only recent administrative decisions", async () => {
    rpcOverrides = {
      getMemberIdentity: linkedMember,
      listGuildEvents: () => Effect.succeed([eventForViewer]),
      listEventActions: () =>
        Effect.succeed([
          { id: 3, action: "openRespawnWindow", at: at(-5) },
          { id: 2, action: "closeRespawnWindow", at: at(-7) },
          { id: 1, action: "updateRankingPoints", at: "2020-01-01T10:00:00Z" },
        ]),
    };
    const result = await invoke("event", { subcommand: "zmiany" });
    expect(result.embeds?.[0]?.toJSON().description).toBe(
      COMMAND_TEXT.events.actions.windows + " · 2",
    );
  });
  it("uses the configured Polish ranking week from a private board click and permits the whole event on demand", async () => {
    rpcOverrides = {
      getMemberIdentity: linkedMember,
      listGuildEvents: () => Effect.succeed([eventForViewer]),
      getEventRanking: () => Effect.succeed([]),
    };

    const boardReply = await Effect.runPromise(
      answerComponent({
        guildId,
        channelId: "chan-1",
        discordId,
        customId: "ll:ev:view:ranking",
        values: [],
        appPermissions: 0n,
      }).pipe(Effect.provide(services)),
    );

    expect(boardReply.embeds?.[0]?.toJSON().title).toContain(
      COMMAND_TEXT.events.periods.WEEKLY,
    );
    await invoke("event", {
      subcommand: "ranking",
      strings: { okres: "LIFETIME" },
    });

    const queries = rpcCalls
      .filter((call) => call.method === "api.getEventRanking")
      .map((call) => call.payload);

    expect(queries).toEqual([
      expect.objectContaining({
        guildId,
        discordId,
        eventId: "event-1",
        from: "2026-11-29T23:00:00.000Z",
        to: "2026-12-06T23:00:00.000Z",
      }),
      expect.objectContaining({ guildId, discordId, eventId: "event-1" }),
    ]);
    expect(queries[1]).not.toHaveProperty("from");
  });
  it("sums the invoker's event points over heroes and ranks them by total", async () => {
    const entry = (heroNpcName: string, id: number, totalPoints: number) => ({
      heroNpcName,
      totalPoints,
      totalKills: 1,
      member: { id, name: `Member ${id}` },
    });

    rpcOverrides = {
      getMemberIdentity: linkedMember,
      listGuildEvents: () =>
        Effect.succeed([{ ...eventForViewer, heroNpcs: [] }]),
      getEventRanking: () =>
        Effect.succeed([
          entry("A", 2, 10),
          entry("A", 1, 6),
          entry("B", 1, 6),
          entry("B", 3, 8),
        ]),
      getEventAnalytics: () =>
        Effect.succeed({
          overview: {
            totalKills: 4,
            participantCount: 3,
            totalPoints: 30,
            coveragePercentage: 50,
            totalLoots: 0,
          },
          leaders: {
            topHunter: {
              winner: {
                member: { name: "Member 2" },
                primaryValue: 2,
              },
            },
            topScorer: { winner: null },
            longestDuty: { winner: null },
          },
        }),
    };

    const reply = await invoke("event", { subcommand: "podsumowanie" });

    const own = reply.embeds?.[0]
      ?.toJSON()
      .fields?.find(({ name }) => name === COMMAND_TEXT.events.summary.own);

    expect(own?.value).toBe(
      COMMAND_TEXT.events.summary.ownResult(1, 3, "12", 2),
    );
    expect(JSON.stringify(reply.embeds?.[0]?.toJSON().fields)).toContain(
      `${COMMAND_TEXT.events.summary.topHunter}: **Member 2**`,
    );
  });

  it("pings the chosen Member only when their statistics are shown publicly", async () => {
    rpcOverrides = {
      getMemberIdentity: linkedMember,
      getGuildKillStats: () =>
        Effect.succeed({
          overview: { guildUniqueKills: 1 },
          memberRanking: [
            {
              member: { name: "Aria", userId: "discord-2" },
              totalParticipations: 1,
              participationsByType: { HERO: 1 },
            },
          ],
        }),
    };

    const statistics = (publiczne: boolean) =>
      invoke("statystyki", {
        users: { gracz: "discord-2" },
        booleans: { publiczne },
      });

    expect((await statistics(true)).pings).toEqual(["discord-2"]);
    expect((await statistics(false)).pings).toBeUndefined();
  });

  it("asks a player without a Lootlog account here to sign in before reading anything", async () => {
    const reply = await invoke("ranking", { strings: { typ: "HERO" } });

    expect(reply.content).toBe(FAILURE_MESSAGES["not-linked"]);
    expect(rpcCalls.map(({ method }) => method)).toEqual([
      "api.getMemberIdentity",
    ]);
  });

  it.each([
    {
      error: new RpcUnauthorizedError(),
      message: FAILURE_MESSAGES.reauthenticate,
    },
    { error: new RpcForbiddenError(), message: FAILURE_MESSAGES.forbidden },
    { error: new RpcUnavailableError(), message: FAILURE_MESSAGES.unavailable },
  ])(
    "answers an RPC failure with what the player can do about it",
    async ({ error, message }) => {
      rpcOverrides = {
        getMemberIdentity: linkedMember,
        listGuildTimers: () => Effect.fail(error),
      };

      expect((await invoke("timery")).content).toBe(message);
    },
  );

  it.each([
    { step: undefined, start: undefined, expected: 15 },
    { step: 30, start: "teraz", expected: 30 },
    { step: 10, start: "+30m", expected: 40 },
    { step: 60, start: undefined, expected: 60 },
  ])(
    "books the next slot for $start on a $step minute grid without requiring a reminder",
    async ({ step, start, expected }) => {
      setSystemTime(new Date(at(4)));
      rpcOverrides = {
        getMemberIdentity:
          step === undefined
            ? linkedMember
            : () =>
                Effect.succeed({
                  userId: "user-1",
                  memberId: 1,
                  reservationTimeGranularityMinutes: step,
                }),
        createGuildReservation: ({ spotId, startsAt, endsAt }) =>
          Effect.succeed({
            id: 33,
            spotId,
            spotName: "Titan A",
            startsAt,
            endsAt,
            canCancel: true,
            author: { displayName: "Aria" },
            sourceOrganization: { name: "One", isCurrent: true },
          }),
      };

      await invoke("rezerwacje", {
        subcommand: "zarezerwuj",
        strings: start ? { miejsce: "titan-a", start } : { miejsce: "titan-a" },
      });

      const reservation = rpcCalls.find(
        ({ method }) => method === "api.createGuildReservation",
      )?.payload;

      expect(reservation).toMatchObject({
        spotId: "titan-a",
        startsAt: at(expected),
        endsAt: at(expected + 60),
      });
      expect(reservation).not.toHaveProperty("reminderMinutesBefore");
    },
  );

  it("does not replay a timer reset after an ambiguous RPC failure", async () => {
    rpcOverrides = {
      getMemberIdentity: linkedMember,
      resetGuildTimer: () => Effect.fail(new RpcUnavailableError()),
    };

    const reply = await Effect.runPromise(
      answerComponent({
        guildId,
        channelId: "chan-1",
        discordId,
        customId: "ll:ta:rst:Aldous|1:Hero",
        values: [],
        appPermissions: 0n,
      }).pipe(Effect.provide(services)),
    );

    expect(reply.content).toBe(FAILURE_MESSAGES.unavailable);
    expect(
      rpcCalls.filter(({ method }) => method === "api.resetGuildTimer"),
    ).toHaveLength(1);
  });

  it("keeps a reset at the Discord ID limit without offering an impossible confirmation", async () => {
    const key = "1:".padEnd(100 - "ll:ta:rst:Aldous|".length, "x");
    rpcOverrides = {
      getMemberIdentity: linkedMember,
      listGuildTimers: () =>
        Effect.succeed([{ ...timer("Hero", 1, 5), timerKey: key }]),
    };
    const reply = await invoke("timer", { strings: { npc: `Aldous|${key}` } });
    const buttons = JSON.stringify(reply.components);
    expect(buttons).toContain(`ll:ta:rst:Aldous|${key}`);
    expect(buttons).not.toContain("ll:ta:del:");
  });

  it("orders active entrances and remaining spawn windows by time left", async () => {
    rpcOverrides = {
      getMemberIdentity: linkedMember,
      listGuildTimers: () =>
        Effect.succeed([
          timer("Later", 30, 40),
          timer("Expired", -20, -5),
          { ...timer("Deleted", 5, 10), deletedAt: at(-1) },
          timer("Open", -5, 5),
          { ...timer("Entrance", -5, -2), entranceClosesAt: at(1) },
        ]),
    };

    const lines = description(await invoke("timery")).split("\n");

    expect(lines).toHaveLength(3);
    expect(lines[0]).toContain("Entrance");
    expect(lines[1]).toContain("Open");
    expect(lines[2]).toContain("Later");
  });

  it.each([
    ["no", 0],
    ["one page of", 1],
    ["several pages of", 40],
  ])(
    "gives every button of the timer list its own ID with %s timers",
    async (_label, count) => {
      rpcOverrides = {
        getMemberIdentity: linkedMember,
        listGuildTimers: () =>
          Effect.succeed(
            Array.from({ length: count }, (_, index) =>
              timer(`Hero ${index}`, 1, 5),
            ),
          ),
      };

      const row = JSON.stringify((await invoke("timery")).components);

      const ids = [...row.matchAll(/"custom_id":"([^"]+)"/g)].map(
        ([, id]) => id,
      );

      expect(ids).toHaveLength(3);
      expect(new Set(ids).size).toBe(3);
    },
  );

  it("lists the newest loots from the API's loots page", async () => {
    rpcOverrides = {
      getMemberIdentity: linkedMember,
      listGuildLoots: () =>
        Effect.succeed({
          items: [
            {
              createdAt: fixedNow.toISOString(),
              world: "aldous",
              items: [{ name: "Hełm Grozy", rarity: "HEROIC" }],
              players: [{ name: "Gracz" }],
              npcs: [{ id: 7, name: "Kotołak", type: "HERO", wt: 80, lvl: 50 }],
            },
          ],
        }),
    };

    const lines = description(await invoke("lupy")).split("\n");

    expect(lines[0]).toContain("Kotołak");
    expect(lines[1]).toContain("Hełm Grozy");
    expect(lines[1]).toContain("Gracz");
  });

  it("tells the player an NPC has no visible kills instead of reporting an outage", async () => {
    rpcOverrides = {
      getMemberIdentity: linkedMember,
      getNpcKillers: () => Effect.succeed({ npc: null, killers: [] }),
    };

    const reply = await invoke("npc", { strings: { nazwa: "999" } });

    expect(reply.content).toBe(COMMAND_TEXT.npc.notFound);
  });

  it("keeps an event ranking with many heroes within Discord's embed limits", async () => {
    const heroNames = Array.from(
      { length: 30 },
      (_, index) => `Heros ${index}`,
    );

    rpcOverrides = {
      getMemberIdentity: linkedMember,
      listGuildEvents: () =>
        Effect.succeed([
          {
            ...eventForViewer,
            heroNpcs: heroNames.map((npcName) => ({
              npcId: null,
              npcName,
              npcLvl: null,
            })),
          },
        ]),
      getEventRanking: () =>
        Effect.succeed(
          heroNames.flatMap((heroNpcName) =>
            Array.from({ length: 10 }, (_, index) => ({
              heroNpcName,
              totalPoints: 100 - index,
              totalKills: 10,
              member: {
                id: 100 + index,
                name: `Członek z długim nickiem ${index}`,
              },
            })),
          ),
        ),
    };

    const reply = await invoke("event", { subcommand: "ranking" });
    const embed = reply.embeds?.[0]?.toJSON();
    const fields = embed?.fields ?? [];

    expect(fields.length).toBeGreaterThan(0);
    expect(fields.length).toBeLessThanOrEqual(25);
    expect(
      [
        embed?.title,
        embed?.footer?.text,
        ...fields.flatMap((f) => [f.name, f.value]),
      ].join("").length,
    ).toBeLessThanOrEqual(6000);
  });

  it("counts characters in the game once and leaves out Web sessions", async () => {
    const presence = (
      platform: string,
      character?: { name: string; world: string },
      isAfk = false,
    ) =>
      character
        ? { platform, status: "online", isAfk, character }
        : { platform, status: "online", isAfk };

    rpcOverrides = {
      getMemberIdentity: linkedMember,
      getOrganizationPresence: () =>
        Effect.succeed({
          presences: [
            presence("game", { name: "Aria", world: "Aldous" }),
            presence("game", { name: "Aria", world: "Aldous" }),
            presence("web-app"),
            presence("game", { name: "Borys", world: "Luvia" }, true),
            presence("game", { name: "Cyra", world: "Luvia" }),
          ],
        }),
    };

    const reply = await invoke("online");

    expect(reply.embeds?.[0]?.toJSON().title).toBe(
      COMMAND_TEXT.online.title(3),
    );
    expect(description(reply).split("\n")).toEqual([
      COMMAND_TEXT.online.world("Luvia", 2, 1),
      COMMAND_TEXT.online.world("Aldous", 1, 0),
    ]);
    expect(
      rpcCalls.find(
        ({ method }) => method === "gateway.getOrganizationPresence",
      )?.payload,
    ).toEqual({
      userId: "user-1",
      discordId,
      organizationId: guildId,
    });
  });

  it("attaches the Organization stats card that the API renders over RPC", async () => {
    const png = new Uint8Array([137, 80, 78, 71]);

    rpcOverrides = { getGuildStatsCard: () => Effect.succeed(png) };

    const reply = await invoke("karta");

    expect(rpcCalls).toEqual([
      { method: "api.getGuildStatsCard", payload: { guildId } },
    ]);
    expect(reply.files?.[0]?.attachment).toEqual(Buffer.from(png));
  });

  it("explains that the stats card is off when the API has no public card", async () => {
    const reply = await invoke("karta");

    expect(reply.content).toBe(COMMAND_TEXT.card.unavailable);
  });

  it("renders the active Bingo 5x5 grid with completed, in-progress, and locked cells", async () => {
    const summary = (id: string, name: string, status: "DRAFT" | "ACTIVE") => ({
      id,
      name,
      world: "Aldous",
      mode: "LOCKOUT" as const,
      size: 5,
      status,
      startsAt: null,
      endsAt: null,
      configuredTileCount: 25,
      participantCount: 2,
      viewerCompletedTiles: 1,
      viewerCompletedLines: 0,
      viewerTotalPoints: 10,
    });

    rpcOverrides = {
      getMemberIdentity: linkedMember,
      listGuildBingoBoards: () =>
        Effect.succeed({
          items: [
            summary("board-draft", "Szkic", "DRAFT"),
            summary("board-active", "Bingo Jesienne", "ACTIVE"),
          ],
        }),
      getGuildBingoBoard: () =>
        Effect.succeed({
          board: summary("board-active", "Bingo Jesienne", "ACTIVE"),
          viewerMemberId: 1,
          tiles: [
            {
              id: "t-0-0",
              row: 0,
              col: 0,
              title: "Legenda",
              lockedByMemberId: 1,
              viewerProgress: {
                currentCount: 1,
                targetCount: 1,
                completedAt: "2026-11-27T12:00:00.000Z",
              },
            },
            {
              id: "t-0-1",
              row: 0,
              col: 1,
              title: "Herosi",
              lockedByMemberId: null,
              viewerProgress: {
                currentCount: 2,
                targetCount: 3,
                completedAt: null,
              },
            },
            {
              id: "t-0-2",
              row: 0,
              col: 2,
              title: "Kolos",
              lockedByMemberId: 2,
              viewerProgress: null,
            },
            {
              id: "t-0-3",
              row: 0,
              col: 3,
              title: "Otchłań",
              lockedByMemberId: null,
              viewerProgress: {
                currentCount: 0,
                targetCount: 5,
                completedAt: null,
              },
            },
          ],
          leaderboard: [
            {
              rank: 1,
              member: { id: 2, name: "Borys" },
              totalPoints: 20,
              completedTileCount: 2,
              completedLines: [],
              isBlackout: false,
            },
            {
              rank: 2,
              member: { id: 1, name: "Aria" },
              totalPoints: 10,
              completedTileCount: 1,
              completedLines: [],
              isBlackout: false,
            },
          ],
        }),
    };

    const boardReply = await invoke("bingo", { subcommand: "tablica" });
    const rankingReply = await invoke("bingo", { subcommand: "ranking" });

    expect(
      rpcCalls.find(({ method }) => method === "api.getGuildBingoBoard")
        ?.payload,
    ).toEqual({
      userId: "user-1",
      discordId,
      guildId,
      boardId: "board-active",
    });
    expect(description(boardReply)).toContain("🟩🟨🔒⬛⬜");
    expect(description(rankingReply)).toContain("Borys");
    expect(description(rankingReply)).toContain(`<@${discordId}>`);
  });

  it("ranks /pasozyt by fewest kills per legendary and falls back to heroics when no legendaries dropped", async () => {
    rpcOverrides = {
      getMemberIdentity: linkedMember,
      getGuildKillStats: () =>
        Effect.succeed({
          overview: { guildUniqueKills: 500 },
          memberRanking: [
            {
              member: { name: "Grinder", userId: "discord-2" },
              totalParticipations: 400,
              participationsByType: {},
            },
            {
              member: { name: "Fart", userId: discordId },
              totalParticipations: 30,
              participationsByType: {},
            },
          ],
        }),
      getGuildMemberLootSummary: () =>
        Effect.succeed({
          members: [
            {
              memberId: 1,
              userId: discordId,
              name: "Fart",
              avatar: null,
              totalLoots: 12,
              legendaryLoots: 2,
              heroicLoots: 3,
              lastNotableLoot: null,
            },
            {
              memberId: 2,
              userId: "discord-2",
              name: "Grinder",
              avatar: null,
              totalLoots: 50,
              legendaryLoots: 2,
              heroicLoots: 10,
              lastNotableLoot: null,
            },
            {
              memberId: 3,
              userId: "discord-3",
              name: "ZeroKills",
              avatar: null,
              totalLoots: 5,
              legendaryLoots: 5,
              heroicLoots: 0,
              lastNotableLoot: null,
            },
          ],
        }),
    };

    const legendaryReply = await invoke("pasozyt", {
      strings: { okres: "7d" },
    });

    const legendaryBody = description(legendaryReply);

    expect(legendaryBody.indexOf(`<@${discordId}>`)).toBeGreaterThan(-1);
    expect(legendaryBody.indexOf(`<@${discordId}>`)).toBeLessThan(
      legendaryBody.indexOf("Grinder"),
    );
    expect(legendaryBody).toContain("`15` bić/legę");
    expect(legendaryBody).not.toContain("ZeroKills");

    rpcOverrides = {
      ...rpcOverrides,
      getGuildMemberLootSummary: () =>
        Effect.succeed({
          members: [
            {
              memberId: 1,
              userId: discordId,
              name: "Fart",
              avatar: null,
              totalLoots: 10,
              legendaryLoots: 0,
              heroicLoots: 5,
              lastNotableLoot: null,
            },
            {
              memberId: 2,
              userId: "discord-2",
              name: "Grinder",
              avatar: null,
              totalLoots: 20,
              legendaryLoots: 0,
              heroicLoots: 4,
              lastNotableLoot: null,
            },
          ],
        }),
    };

    const heroicReply = await invoke("pasozyt");
    const heroicBody = description(heroicReply);

    expect(heroicBody).toContain(COMMAND_TEXT.parasite.subtitleHeroicFallback);
    expect(heroicBody).toContain("`6` bić/herosa");
  });

  it("ranks /pechowiec by highest kills among members with zero legendaries", async () => {
    rpcOverrides = {
      getMemberIdentity: linkedMember,
      getGuildKillStats: () =>
        Effect.succeed({
          overview: { guildUniqueKills: 900 },
          memberRanking: [
            {
              member: { name: "Szczesciarz", userId: "discord-2" },
              totalParticipations: 900,
              participationsByType: {},
            },
            {
              member: { name: "Susza", userId: "discord-3" },
              totalParticipations: 650,
              participationsByType: {},
            },
            {
              member: { name: "Ja", userId: discordId },
              totalParticipations: 120,
              participationsByType: {},
            },
          ],
        }),
      getGuildMemberLootSummary: () =>
        Effect.succeed({
          members: [
            {
              memberId: 2,
              userId: "discord-2",
              name: "Szczesciarz",
              avatar: null,
              totalLoots: 30,
              legendaryLoots: 1,
              heroicLoots: 4,
              lastNotableLoot: null,
            },
          ],
        }),
    };

    const reply = await invoke("pechowiec", { strings: { okres: "30d" } });
    const body = description(reply);

    expect(body).not.toContain("Szczesciarz");
    expect(body.indexOf("Susza")).toBeLessThan(body.indexOf(`<@${discordId}>`));
    expect(body).toContain("650");

    const afterRemoval = await invoke("pechowiec", {
      currentMembers: [discordId],
    });

    expect(description(afterRemoval)).not.toContain("Susza");
    expect(description(afterRemoval)).toContain(`<@${discordId}>`);
  });

  it("scores /pojedynek across kills, legendaries, heroics, and luck while rejecting self-duels", async () => {
    rpcOverrides = {
      getMemberIdentity: linkedMember,
      getGuildKillStats: () =>
        Effect.succeed({
          overview: { guildUniqueKills: 500 },
          memberRanking: [
            {
              member: { name: "Alfa", userId: discordId },
              totalParticipations: 120,
              participationsByType: {},
            },
            {
              member: { name: "Beta", userId: "discord-2" },
              totalParticipations: 300,
              participationsByType: {},
            },
          ],
        }),
      getGuildMemberLootSummary: () =>
        Effect.succeed({
          members: [
            {
              memberId: 1,
              userId: discordId,
              name: "Alfa",
              avatar: "avatar-alfa",
              totalLoots: 25,
              legendaryLoots: 3,
              heroicLoots: 8,
              lastNotableLoot: {
                itemName: "Miecz Potegi",
                rarity: "LEGENDARY",
                createdAt: "2026-11-30T12:00:00.000Z",
              },
            },
            {
              memberId: 2,
              userId: "discord-2",
              name: "Beta",
              avatar: null,
              totalLoots: 20,
              legendaryLoots: 1,
              heroicLoots: 4,
              lastNotableLoot: null,
            },
          ],
        }),
    };

    const selfReply = await invoke("pojedynek", {
      users: { gracz: discordId },
    });

    expect(selfReply.content).toBe(COMMAND_TEXT.duel.selfError);

    const duelReply = await invoke("pojedynek", {
      displayNames: { [discordId]: "Alfa", "discord-2": "Beta" },
      users: { gracz: "discord-2" },
      booleans: { publiczne: true },
    });

    const removed = await invoke("pojedynek", {
      users: { gracz: "discord-2" },
      currentMembers: [discordId],
      booleans: { publiczne: true },
    });

    expect(removed.pings).toBeUndefined();
    expect(removed.embeds).toBeUndefined();

    expect(duelReply.pings).toEqual(["discord-2"]);
    expect(description(duelReply)).toContain("**3 : 1**");
    expect(description(duelReply)).toContain("@discord-2");
    const fields = duelReply.embeds?.[0]?.data.fields;
    const alfa = fields?.find((field) => field.name.includes("Alfa"));
    const beta = fields?.find((field) => field.name.includes("Beta"));

    expect(alfa?.value).toContain("Miecz Potegi");
    expect(beta?.value).toContain("300");
    expect(beta?.value).not.toContain("Miecz Potegi");
  });

  it("picks /noob-dnia deterministically per Warsaw calendar day regardless of member order", async () => {
    const membersA = [
      { id: 1, userId: "discord-4", name: "Aria", avatar: "av1", color: null },
      { id: 2, userId: "discord-2", name: "Borys", avatar: "av2", color: null },
      { id: 3, userId: "discord-3", name: "Cezar", avatar: "av3", color: null },
    ];

    rpcOverrides = {
      getMemberIdentity: linkedMember,
      listGuildMembersSummary: () => Effect.succeed(membersA),
    };

    const displayNames = { "discord-2": "Nowy nick", "discord-3": "Cezar" };

    const first = await invoke("noob-dnia", {
      displayNames,
      booleans: { publiczne: true },
    });

    rpcOverrides = {
      ...rpcOverrides,
      listGuildMembersSummary: () => Effect.succeed([...membersA].reverse()),
    };

    const second = await invoke("noob-dnia", { displayNames });

    expect(description(first)).toBe(description(second));
    expect(description(second)).toContain("Nowy nick");
    expect(description(second)).toContain("@discord-2");
    expect(description(second)).not.toContain("<@");
    expect(second.pings).toBeUndefined();

    const afterRemoval = await invoke("noob-dnia", {
      displayNames,
      currentMembers: ["discord-3"],
      booleans: { publiczne: true },
    });

    expect(afterRemoval.pings).toEqual(["discord-3"]);
    expect(description(afterRemoval)).toContain("Cezar");

    const empty = await invoke("noob-dnia", { currentMembers: [] });
    expect(description(empty)).toBe(COMMAND_TEXT.noobOfTheDay.empty);
    expect(first.embeds?.[0]?.data.title).toContain("01.12.2026");

    setSystemTime(new Date("2026-12-02T12:00:00.000Z"));

    const nextDay = await invoke("noob-dnia");

    expect(nextDay.embeds?.[0]?.data.title).toContain("02.12.2026");
  });

  it("displays an organization document via /dokument", async () => {
    rpcOverrides = {
      getMemberIdentity: () =>
        Effect.succeed({ userId: "user-1", memberId: 42 }),
      getGuildDoc: () =>
        Effect.succeed({
          id: "doc-1",
          title: "Regulamin podziału legend",
          updatedAt: "2026-12-01T10:00:00.000Z",
          updatedByName: "Aldous",
          contentText: "## Zasady\n\n• Każdy ma równy udział.",
        }),
    };

    const reply = await invoke("dokument", { strings: { dokument: "doc-1" } });

    expect(reply.embeds?.[0]?.toJSON().title).toBe(
      COMMAND_TEXT.docs.title("Regulamin podziału legend"),
    );
    expect(description(reply)).toContain("Każdy ma równy udział");
  });

  it("lists watched items via /obserwuj lista", async () => {
    rpcOverrides = {
      getMemberIdentity: () =>
        Effect.succeed({ userId: "user-1", memberId: 42 }),
      listUserWatchedItems: () =>
        Effect.succeed([
          {
            id: 7,
            itemId: 901,
            itemName: "Pierścień Przeznaczenia",
            world: "Aldous",
            enabled: true,
          },
        ]),
    };

    const reply = await invoke("obserwuj", { subcommand: "lista" });

    expect(description(reply)).toContain("Pierścień Przeznaczenia");
    expect(description(reply)).toContain("Aldous");
  });

  it("shows exact latest Abyss rating from game alongside recorded delta via /otchlan", async () => {
    rpcOverrides = {
      getMemberIdentity: () =>
        Effect.succeed({ userId: "user-1", memberId: 42 }),
      getUserAbyssSummary: () =>
        Effect.succeed({
          characters: [{ id: "char-1", name: "Kamil", world: "Aldous" }],
          selectedCharacterId: "char-1",
          latestRating: 1842,
          latestBattleAt: "2026-12-01T11:30:00.000Z",
          seasons: [
            {
              id: "abyss-1",
              startedAt: "2026-11-01T00:00:00.000Z",
              endedAt: "2026-12-01T11:30:00.000Z",
              totalBattles: 40,
              wins: 28,
              losses: 12,
              winRate: 70,
              peakRating: 1910,
              totalRatingDelta: 124,
            },
          ],
        }),
    };

    const reply = await invoke("otchlan");
    const fields = reply.embeds?.[0]?.toJSON().fields ?? [];

    expect(
      fields.find((f) => f.name === COMMAND_TEXT.pvp.latestRating)?.value,
    ).toContain("1842");
    expect(
      fields.find((f) => f.name === COMMAND_TEXT.pvp.peakRating)?.value,
    ).toContain("1910");
    expect(
      fields.find((f) => f.name === COMMAND_TEXT.pvp.seasonDelta)?.value,
    ).toContain("+124");
  });

  it("assigns the clicking member even if the public menu was rendered for an assigned member", async () => {
    rpcOverrides = {
      getMemberIdentity: linkedMember,
      listEventMaps: () =>
        Effect.succeed([
          {
            heroId: "hero",
            npcName: "Hero",
            npcLvl: 100,
            maps: [
              {
                id: "map",
                mapName: "Map",
                mapId: 1,
                assignedMembers: [{ id: 2, name: "Author", userId: "author" }],
              },
            ],
          },
        ]),
      selfAssignEventMap: () => Effect.succeed({ success: true }),
      listGuildEvents: () => Effect.succeed([]),
    };

    const reply = await Effect.runPromise(
      answerComponent({
        guildId,
        channelId: "chan-1",
        discordId,
        customId: "ll:ev:map:event-1",
        values: ["u:map"],
        appPermissions: 0n,
      }).pipe(Effect.provide(services)),
    );

    expect(reply.content).toBe(COMMAND_TEXT.actions.eventMapAssigned);
    expect(rpcCalls.map((call) => call.method)).not.toContain(
      "api.selfUnassignEventMap",
    );
  });

  it.each(["refused", "owner", "unknown"] as const)(
    "protects public messages and waits for Discord acknowledgment (%s)",
    async (mode) => {
      const client = new Client({ intents: [] });

      try {
        const completed = Promise.withResolvers<void>();
        registerSlashCommands(client, (effect) => {
          void Effect.runPromise(effect.pipe(Effect.provide(services))).then(
            completed.resolve,
            completed.reject,
          );
        });
        const editReply = mock(async () => undefined);
        const followUp = mock(async () => undefined);

        const deferReply = mock(async () => {
          if (mode === "refused") throw new Error("Already acknowledged");
        });

        for (const listener of client.listeners(Events.InteractionCreate)) {
          listener({
            inGuild: () => true,
            isChatInputCommand: () => false,
            isAutocomplete: () => false,
            isButton: () => true,
            isStringSelectMenu: () => false,
            guildId,
            channelId: "chan-1",
            message: {
              id: "board",
              interactionMetadata:
                mode === "owner" ? { user: { id: discordId } } : undefined,
              flags: { has: () => false },
            },
            user: { id: discordId },
            customId:
              mode === "refused" ? "ll:ta:rst:Aldous|1:Hero" : "ll:tm:1:|",
            appPermissions: { bitfield: 0n },
            memberPermissions: { bitfield: 0n },
            deferReply,
            deferUpdate: async () => undefined,
            editReply,
            followUp,
          });
        }

        await completed.promise;

        if (mode === "refused") {
          expect(rpcCalls).toEqual([]);
        } else if (mode === "unknown") {
          expect(deferReply).toHaveBeenCalledWith({
            flags: MessageFlags.Ephemeral,
          });
        } else {
          expect(editReply).not.toHaveBeenCalled();
          expect(followUp).toHaveBeenCalledWith(
            expect.objectContaining({ flags: MessageFlags.Ephemeral }),
          );
        }
      } finally {
        await client.destroy();
      }
    },
  );

  it("handles interactive ranking period switch and user context stats", async () => {
    rpcOverrides = {
      getMemberIdentity: () =>
        Effect.succeed({ userId: "user-1", memberId: 42 }),
      getGuildKillStats: () =>
        Effect.succeed({
          overview: { guildUniqueKills: 5 },
          memberRanking: [
            {
              member: { name: "Aldous", userId: discordId },
              totalParticipations: 5,
              participationsByType: { HERO: 5 },
            },
          ],
        }),
    };

    const componentReply = await Effect.runPromise(
      answerComponent({
        guildId,
        channelId: "chan-1",
        discordId,
        customId: "ll:rk:7d:HERO",
        values: [],
        appPermissions: 0n,
      }).pipe(Effect.provide(services)),
    );

    expect(componentReply.updateOriginal).toBe(true);
    expect(componentReply.embeds?.[0]?.toJSON().title).toContain(
      "Ostatni tydzień",
    );

    const contextReply = await Effect.runPromise(
      answerUserContext(COMMAND_TEXT.actions.userContextStats, {
        guildId,
        discordId,
        targetDiscordId: discordId,
        appPermissions: 0n,
      }).pipe(Effect.provide(services)),
    );

    expect(contextReply.embeds?.[0]?.toJSON().title).toContain("Aldous");
  });
});

describe("Discord live boards", () => {
  const guildId = "123456789012345677";

  const identity = {
    guildId,
    channelId: "123456789012345678",
    kind: "timers" as const,
  };

  const publishOptions = { ...identity, ownerDiscordId: discordId };

  const board = {
    ...publishOptions,
    messageId: "123456789012345679",
    world: null,
  };

  const claimed = {
    status: "claimed" as const,
    retryMs: 0,
    token: "lease",
    board,
    digest: null,
  };

  const clientForBoard = async () => {
    const client = new Client({ intents: [] });
    spyOn(client.rest, "get")
      .mockResolvedValueOnce({ id: guildId })
      .mockResolvedValue({
        id: board.channelId,
        type: ChannelType.GuildText,
        guild_id: guildId,
      });

    await client.guilds.fetch(guildId);

    return client;
  };

  const missing = (code: number) =>
    new DiscordAPIError(
      { code, message: "Unknown resource" },
      code,
      404,
      "PATCH",
      "https://discord.com/api/v10/channels/1/messages/1",
      {},
    );

  let client: Client;
  beforeEach(async () => {
    client = await clientForBoard();
    rpcOverrides = {
      getMemberIdentity: linkedMember,
      listGuildTimers: () => Effect.succeed([]),
      listLiveBoards: () => Effect.succeed([board.channelId]),
      claimLiveBoard: () => Effect.succeed(claimed),
      finishLiveBoard: () => Effect.succeed(true),
    };
  });
  afterEach(async () => {
    await client.destroy();
  });

  it("refuses to edit a direct message with Organization data", async () => {
    spyOn(client.rest, "get").mockResolvedValue({
      id: board.channelId,
      type: ChannelType.DM,
      recipients: [],
    });

    const patch = spyOn(client.rest, "patch").mockResolvedValue({
      id: board.messageId,
      channel_id: board.channelId,
    });

    await Effect.runPromise(
      makeLiveBoards(client)
        .refreshBoard({ ...identity, messageId: null })
        .pipe(Effect.provide(services)),
    );

    expect(patch).not.toHaveBeenCalled();
  });

  it("omits event summaries when the board audience cannot be verified", async () => {
    const patch = spyOn(client.rest, "patch").mockResolvedValue({
      id: board.messageId,
      channel_id: board.channelId,
    });

    const boards = makeLiveBoards(client);
    await Effect.runPromise(
      boards
        .publishBoard({ ...publishOptions, kind: "event-alerts" })
        .pipe(Effect.provide(services)),
    );
    expect(JSON.stringify(patch.mock.calls)).toContain(
      COMMAND_TEXT.events.privateBoard,
    );
  });
  it("only replaces a board after Discord confirms the original message is missing", async () => {
    const boards = makeLiveBoards(client);

    const patch = spyOn(client.rest, "patch").mockRejectedValue(
      new Error("ETIMEDOUT"),
    );

    const send = spyOn(client.rest, "post").mockRejectedValue(
      new Error("offline"),
    );

    const publish = () =>
      Effect.runPromise(
        boards.publishBoard(publishOptions).pipe(Effect.provide(services)),
      );

    await publish();
    expect(patch).toHaveBeenCalledTimes(1);
    expect(send).not.toHaveBeenCalled();
    patch.mockRejectedValue(missing(10008));
    await publish();
    expect(send).toHaveBeenCalledTimes(1);
  });

  it.each(["cooldown", "busy"] as const)(
    "skips rendering and editing when a manual refresh hits %s",
    async (status) => {
      rpcOverrides = {
        ...rpcOverrides,
        claimLiveBoard: () =>
          Effect.succeed({
            status,
            retryMs: 1000,
            board: null,
            token: null,
            digest: null,
          }),
      };

      const patch = spyOn(client.rest, "patch").mockRejectedValue(
        new Error("unexpected edit"),
      );

      const result = await Effect.runPromise(
        makeLiveBoards(client)
          .refreshBoard({ ...identity, messageId: board.messageId })
          .pipe(Effect.provide(services)),
      );

      expect(result.status).toBe(status);
      expect(rpcCalls).toEqual([
        {
          method: "api.claimLiveBoard",
          payload: {
            ...identity,
            action: "manual",
            messageId: board.messageId,
          },
        },
      ]);
      expect(patch).not.toHaveBeenCalled();
    },
  );

  it("rejects repeated clicks locally while the shared button cooldown is active", async () => {
    const boards = makeLiveBoards(client);

    rpcOverrides = {
      ...rpcOverrides,
      claimLiveBoard: () =>
        Effect.succeed({
          ...claimed,
          status: "cooldown",
          retryMs: 12000,
          token: null,
        }),
    };

    const click = () =>
      Effect.runPromise(
        boards
          .refreshBoard({ ...identity, messageId: board.messageId })
          .pipe(Effect.provide(services)),
      );

    await click();
    expect((await click()).status).toBe("cooldown");
    expect(
      rpcCalls.filter((call) => call.method === "api.claimLiveBoard"),
    ).toHaveLength(1);
  });

  it("coalesces overlapping notifications into one trailing refresh", async () => {
    const boards = makeLiveBoards(client);
    const started = Promise.withResolvers<void>();
    const resume = Promise.withResolvers<void>();
    const tasks: Promise<void>[] = [];
    let requests = 0;
    rpcOverrides = {
      ...rpcOverrides,
      listLiveBoards: () =>
        Effect.promise(async () => {
          requests++;
          started.resolve();
          await resume.promise;

          return [];
        }),
    };

    const notify = () =>
      boards.scheduleGuildRefresh(guildId, "timers", (effect) => {
        tasks.push(Effect.runPromise(effect.pipe(Effect.provide(services))));
      });

    notify();
    await started.promise;
    notify();
    notify();
    notify();
    resume.resolve();

    for (const task of tasks) await task;
    expect(requests).toBe(2);
  });

  it("uses the last successful digest to skip identical edits across bot instances", async () => {
    let digest: string | null = null;
    let offline = true;
    rpcOverrides = {
      ...rpcOverrides,
      claimLiveBoard: () => Effect.succeed({ ...claimed, digest }),
      finishLiveBoard: (payload) => {
        if (offline) {
          offline = false;

          return Effect.fail(new RpcUnavailableError());
        }

        if (payload.action === "save") digest = payload.digest;

        return Effect.succeed(true);
      },
    };

    const patch = spyOn(client.rest, "patch").mockResolvedValue({
      id: board.messageId,
      channel_id: board.channelId,
    });

    const refresh = () =>
      Effect.runPromise(
        makeLiveBoards(client)
          .refreshBoard({ ...identity, messageId: null })
          .pipe(Effect.provide(services)),
      );

    expect((await refresh()).status).toBe("updated");

    setSystemTime(new Date(at(1)));
    expect((await refresh()).status).toBe("unchanged");
    expect(patch).toHaveBeenCalledTimes(1);
    rpcOverrides = {
      ...rpcOverrides,
      listGuildTimers: () => Effect.succeed([timer("Open", -5, 5)]),
    };
    expect((await refresh()).status).toBe("updated");
    expect(patch).toHaveBeenCalledTimes(2);
  });

  it.each([
    { reason: "unknown message", error: missing(10008), action: "delete" },
    { reason: "unknown channel", error: missing(10003), action: "delete" },
    { reason: "timeout", error: new Error("ETIMEDOUT"), action: "release" },
  ])(
    "finalizes an automatic refresh with $action after $reason",
    async ({ error, action }) => {
      if (error instanceof DiscordAPIError && error.code === 10003) {
        spyOn(client.rest, "get").mockRejectedValue(error);
      } else {
        spyOn(client.rest, "patch").mockRejectedValue(error);
      }

      await Effect.runPromise(
        makeLiveBoards(client)
          .refreshBoard({ ...identity, messageId: null })
          .pipe(Effect.provide(services)),
      );
      expect(
        rpcCalls.filter((call) => call.method === "api.finishLiveBoard"),
      ).toEqual([
        {
          method: "api.finishLiveBoard",
          payload: expect.objectContaining({
            ...identity,
            token: claimed.token,
            action,
          }),
        },
      ]);
    },
  );
});
