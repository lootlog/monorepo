import { expect, test } from "bun:test";
import { RateLimitedError } from "@lootlog/protocol/http/errors";
import { AccountGuildOperationError } from "#src/guilds/account-guild-data";
import { syncRefreshFailure } from "./guild-operator.shared.js";

test("reports a Discord sync refresh inside its cooldown as a cooldown, not an outage", () => {
  const cooldown = new AccountGuildOperationError({
    cause: new RateLimitedError({
      code: "DISCORD_SYNC_REFRESH_COOLDOWN",
      message: "Discord sync was refreshed too recently",
      retryAfterMs: 60_000,
    }),
  });

  const outage = new AccountGuildOperationError({
    cause: new Error("Discord bot unavailable"),
  });

  expect(syncRefreshFailure(cooldown)._tag).toBe("GuildSyncCooldown");
  expect(syncRefreshFailure(outage)._tag).toBe("GuildOperatorError");
});
