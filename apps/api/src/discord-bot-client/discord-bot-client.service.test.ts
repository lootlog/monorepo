import { RpcUnavailableError } from "@lootlog/rpc/errors";
import { describe, expect, it, vi } from "bun:test";
import { Effect } from "effect";
import { makeDiscordBotClient } from "./discord-bot-client.js";

describe("DiscordBotClientService", () => {
  it("fails closed on an unavailable RPC response", async () => {
    const refreshGuildChannels = vi.fn(() =>
      Effect.fail(
        new RpcUnavailableError({ message: "Discord synchronization failed" }),
      ),
    );

    await expect(
      Effect.runPromise(
        makeDiscordBotClient({
          refreshGuildChannels,
          createGuildScheduledEvent: () => Effect.void,
        }).refreshGuildChannels("guild-a"),
      ),
    ).rejects.toThrow("Discord synchronization failed");
  });
});
