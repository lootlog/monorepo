import { Effect, Layer } from "effect";
import { ApiDatabase } from "#src/database/drizzle/database";
import {
  OrganizationOperatorData,
  makeOrganizationOperatorData,
} from "#src/guilds/organization-operator.data-layer";
import { syncRefreshFailure } from "#src/guilds/organization-operator.shared";
import { GuildDiscordSync } from "#src/runtime/features/organizations";
import { MemberServices } from "#src/runtime/features/members";
import { NotificationsServices } from "#src/runtime/features/notifications";
import {
  ApiRedis,
  guildLifecycleCache,
} from "#src/runtime/infrastructure/api-redis";

export const organizationOperatorData = Layer.effect(
  OrganizationOperatorData,
  Effect.gen(function* () {
    const database = yield* ApiDatabase;
    const redis = yield* ApiRedis;
    const discordSync = yield* GuildDiscordSync;
    const { memberDelivery } = yield* MemberServices;
    const { rebuild, recurrence } = yield* NotificationsServices;

    return makeOrganizationOperatorData(database, {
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
