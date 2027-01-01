import { Effect, Layer } from "effect";
import { ApiDatabase } from "#src/database/drizzle/database";
import {
  GuildOperatorData,
  makeGuildOperatorData,
} from "#src/guilds/guild-operator.data-layer";
import { syncRefreshFailure } from "#src/guilds/guild-operator.shared";
import { GuildDiscordSync } from "#src/runtime/features/guilds";
import { MemberServices } from "#src/runtime/features/members";
import { NotificationsServices } from "#src/runtime/features/notifications";
import {
  ApiRedis,
  guildLifecycleCache,
} from "#src/runtime/infrastructure/api-redis";

export const guildOperatorData = Layer.effect(
  GuildOperatorData,
  Effect.gen(function* () {
    const database = yield* ApiDatabase;
    const redis = yield* ApiRedis;
    const discordSync = yield* GuildDiscordSync;
    const { memberDelivery } = yield* MemberServices;
    const { rebuild, recurrence } = yield* NotificationsServices;

    return makeGuildOperatorData(database, {
      refreshDiscordSync: (guildId) =>
        discordSync
          .refreshGuildDiscordSync(guildId)
          .pipe(Effect.mapError(syncRefreshFailure)),
      deliverMemberChanges: memberDelivery.deliverAll,
      ...guildLifecycleCache(redis),
      restoreNotificationRule: (ruleId) =>
        rebuild
          .rebuildRule(ruleId)
          .pipe(Effect.andThen(() => recurrence(ruleId))),
    });
  }),
);
