import { makeRpcClient } from "@lootlog/rpc/client";
import { DiscordBotRpcGroup } from "@lootlog/rpc/discord-bot";
import { makeRpcTestHttpClient, testRpcUpstream } from "@lootlog/rpc/testing";
import { describe, expect, mock, test } from "bun:test";
import { HttpRouter, HttpServer } from "effect/http";
import { Effect, Layer } from "effect";
import {
  BotRpcHandlers,
  BotServices,
  BotHttpRoutes,
} from "../src/bot-application.js";

const syncState = (guildId: string) => ({
  guildId,
  status: "SYNCED" as const,
  hasRequiredPermissions: true,
  requiredPermissions: [],
  grantedPermissions: [],
  missingPermissions: [],
  channelCount: 0,
  selectableChannelCount: 0,
  lastAttemptAt: null,
  lastSuccessAt: null,
  lastError: null,
  updatedAt: "2026-09-03T00:00:00.000Z",
});

const services = (): BotServices["Service"] => ({
  delivery: {
    editNotification: () => Effect.die("Unexpected edit"),
    sendNotification: () =>
      Effect.die(new Error("Unexpected notification send in HTTP test")),
  },
  sync: {
    refreshGuildChannels: mock((guildId: string) =>
      Effect.succeed({
        guildId,
        channels: [],
        syncState: syncState(guildId),
      }),
    ),
  },
  rest: { post: mock(async () => ({ id: "ev-1" })) },
  liveBoards: {
    scheduleGuildRefresh: () => {},
  },
  runInteraction: () => {},
});

describe("Discord bot HTTP & RPC contracts", () => {
  test("serves health over HTTP", async () => {
    const boundary = HttpRouter.toWebHandler(
      BotHttpRoutes.pipe(Layer.provide(HttpServer.layerServices)),
      { disableLogger: true },
    );

    const response = await boundary.handler(
      new Request("http://localhost/healthz"),
    );

    await boundary.dispose();
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("OK");
  });

  test("refreshes channels and creates a guild-only Discord event over RPC", async () => {
    const bot = services();

    const handlers = BotRpcHandlers.pipe(
      Layer.provide(Layer.succeed(BotServices, bot)),
    );

    const result = await Effect.runPromise(
      Effect.gen(function* () {
        const client = yield* makeRpcClient(DiscordBotRpcGroup, {
          ...testRpcUpstream,
          spanPrefix: "test.rpc-client",
        });

        yield* client.createGuildScheduledEvent({
          guildId: "guild-1",
          name: "Event",
          description: "Aldous",
          location: "https://lootlog.test/guild-1/events/1",
          startsAt: "2030-01-01T10:00:00.000Z",
          endsAt: "2030-01-01T11:00:00.000Z",
        });

        return yield* client.refreshGuildChannels({ guildId: "guild-1" });
      }).pipe(
        Effect.scoped,
        Effect.provide(
          makeRpcTestHttpClient(DiscordBotRpcGroup, handlers, ["api"]),
        ),
      ),
    );

    expect(bot.rest.post).toHaveBeenCalledWith(
      "/guilds/guild-1/scheduled-events",
      expect.objectContaining({
        body: expect.objectContaining({
          privacy_level: 2,
          entity_type: 3,
          entity_metadata: {
            location: "https://lootlog.test/guild-1/events/1",
          },
          scheduled_start_time: "2030-01-01T10:00:00.000Z",
          scheduled_end_time: "2030-01-01T11:00:00.000Z",
        }),
      }),
    );
    expect(result).toEqual({
      guildId: "guild-1",
      channels: [],
      syncState: syncState("guild-1"),
    });
  });
});
