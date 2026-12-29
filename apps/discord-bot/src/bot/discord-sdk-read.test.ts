import { describe, expect, mock, test } from "bun:test";
import { DiscordAPIError } from "discord.js";
import { TestClock } from "effect/testing";
import { Effect, Fiber } from "effect";
import { discordSdkRead } from "./discord-sdk-read.js";

describe("Discord SDK read adapter", () => {
  test("retries a failed idempotent SDK read within the bound", async () => {
    let attempt = 0;

    const execute = mock(async () => {
      attempt += 1;

      if (attempt < 3) throw new Error("temporary Discord failure");

      return "ready";
    });

    await expect(
      Effect.runPromise(discordSdkRead("fetchGuild", execute)),
    ).resolves.toBe("ready");
    expect(execute).toHaveBeenCalledTimes(3);
  });

  test("stops after three failed reads and never retries missing permissions", async () => {
    const denied = new DiscordAPIError(
      { code: 50013, message: "Missing Permissions" },
      50013,
      403,
      "GET",
      "https://discord.com/api/v10/guilds/1",
      {},
    );

    for (const [cause, attempts] of [
      [new Error("unavailable"), 3],
      [denied, 1],
    ] as const) {
      const execute = mock(() => Promise.reject(cause));

      const failure = await Effect.runPromise(
        Effect.gen(function* () {
          const fiber = yield* Effect.forkChild(
            Effect.flip(discordSdkRead("fetchGuild", execute)),
          );

          yield* TestClock.adjust("1 minute");

          return yield* Fiber.join(fiber);
        }).pipe(Effect.provide(TestClock.layer())),
      );

      expect(execute).toHaveBeenCalledTimes(attempts);
      expect(failure).toMatchObject({
        operation: "fetchGuild",
        retryable: attempts === 3,
        cause,
      });
    }
  });

  test("propagates interruption without starting another attempt", async () => {
    const started = Promise.withResolvers<void>();

    const execute = mock(() => {
      started.resolve();

      return new Promise<never>(() => undefined);
    });

    const fiber = Effect.runFork(discordSdkRead("fetchGuild", execute));
    await started.promise;

    await Effect.runPromise(Fiber.interrupt(fiber));

    expect(execute).toHaveBeenCalledTimes(1);
  });
});
