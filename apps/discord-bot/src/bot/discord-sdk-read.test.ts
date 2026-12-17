import { describe, expect, mock, test } from "bun:test";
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
