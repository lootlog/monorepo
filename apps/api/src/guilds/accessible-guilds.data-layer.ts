import { readGuildOrderPreference } from "./guild-order-query.js";
import { sortGuildsByPreference } from "./guild-order.js";
import {
  accessibleGuildsQuery,
  activeGuildMemberJoin,
} from "#src/members/member-access-query";
import { apiKeyCacheSuffix } from "#src/runtime/auth/organization-scope";
import { Clock, Effect, Schema } from "effect";
import type { RedisError } from "effect/persistence/Redis";
import { Capability } from "@lootlog/schema/permissions";
import type { RuntimeEnvironment } from "@lootlog/schema/runtime-environment";
import type { ApiDatabase } from "#src/database/drizzle/database";
import { memberTable } from "#src/database/drizzle/organization.schema";
import { getMemberCacheSoftTtl } from "#src/members/member-cache";
import { MEMBER_REFRESH_PRIORITY } from "#src/members/member-refresh-queue";
import {
  type AuthenticatedIdentity,
  accountOrganizationOperation,
} from "./account-organization-data.js";

const CACHE_TTL_SECONDS = 30;

export const GuildSummaryCacheSchema = Schema.mutable(
  Schema.Array(
    Schema.Struct({
      id: Schema.String,
      name: Schema.String,
      icon: Schema.NullOr(Schema.String),
      vanityUrl: Schema.NullOr(Schema.String),
      ownerId: Schema.String,
      publicStatsCardEnabled: Schema.Boolean,
      hasLootlogAccess: Schema.Boolean,
      isAccessDataStale: Schema.Boolean,
    }),
  ),
);

export type GuildSummary = (typeof GuildSummaryCacheSchema.Type)[number];

export interface AccessibleGuildPorts {
  readonly getCached: (
    key: string,
  ) => Effect.Effect<GuildSummary[] | null, unknown>;
  readonly setCached: (
    key: string,
    value: GuildSummary[],
    ttlSeconds: number,
  ) => Effect.Effect<void, RedisError>;
  readonly setIfAbsent: (
    key: string,
    value: string,
    ttlSeconds: number,
  ) => Effect.Effect<boolean, unknown>;
  readonly deleteCached: (key: string) => Effect.Effect<void, RedisError>;
  readonly queueRefresh: (options: {
    readonly discordId: string;
    readonly guildId: string;
    readonly userId: string;
    readonly priority: number;
    readonly reason: string;
  }) => Effect.Effect<void, unknown>;
}

export const makeAccessibleGuilds = (
  database: typeof ApiDatabase.Service,
  ports: AccessibleGuildPorts,
  environment: RuntimeEnvironment,
) => {
  const refreshMarkerTtlSeconds = Math.ceil(
    getMemberCacheSoftTtl(environment) / 1000,
  );

  const queue = (
    identity: AuthenticatedIdentity,
    guilds: readonly GuildSummary[],
    reason: string,
  ) =>
    Effect.forEach(
      guilds.filter(
        (guild) =>
          guild.ownerId !== identity.discordId && guild.isAccessDataStale,
      ),
      ({ id: guildId }) => {
        const markerKey = `member:refresh:background:${identity.userId}:${guildId}`;

        return Effect.uninterruptibleMask((restore) =>
          ports.setIfAbsent(markerKey, "1", refreshMarkerTtlSeconds).pipe(
            Effect.flatMap((claimed) =>
              claimed
                ? restore(
                    ports.queueRefresh({
                      ...identity,
                      guildId,
                      priority: MEMBER_REFRESH_PRIORITY.BACKGROUND,
                      reason,
                    }),
                  ).pipe(
                    Effect.onError(() =>
                      ports.deleteCached(markerKey).pipe(Effect.ignore),
                    ),
                  )
                : Effect.void,
            ),
          ),
        ).pipe(Effect.ignore);
      },
      { concurrency: "unbounded", discard: true },
    );

  const operation = Effect.fn("getCurrentUserAccessibleGuilds")(function* (
    identity: AuthenticatedIdentity,
  ) {
    const cacheKey = `user:${identity.userId}:discord:${identity.discordId}:accessible-guilds${yield* apiKeyCacheSuffix}`;
    const cached = yield* ports.getCached(cacheKey);

    if (cached !== null) {
      yield* queue(identity, cached, "guild-access-cache-background");

      return cached;
    }

    const accessible = database
      .$with("accessible_guilds")
      .as(
        yield* accessibleGuildsQuery(database, identity.discordId, [
          Capability.LOOTLOG_ACCESS,
        ]),
      );

    const { id, name, icon, vanityUrl, ownerId, publicStatsCardEnabled } =
      accessible.guild;

    const [guilds, preferredIds] = yield* Effect.all(
      [
        database
          .with(accessible)
          .select({
            id,
            name,
            icon,
            vanityUrl,
            ownerId,
            publicStatsCardEnabled,
            lastDiscordSyncAt: memberTable.lastDiscordSyncAt,
            updatedAt: memberTable.updatedAt,
          })
          .from(accessible)
          .leftJoin(memberTable, activeGuildMemberJoin(identity.discordId, id)),
        readGuildOrderPreference(database, identity.userId),
      ],
      { concurrency: "unbounded" },
    );

    if (guilds.length === 0) return [];

    const staleThreshold =
      (yield* Clock.currentTimeMillis) - getMemberCacheSoftTtl(environment);

    const summaries = guilds.map(
      ({ lastDiscordSyncAt, updatedAt, ...guild }): GuildSummary => ({
        ...guild,
        hasLootlogAccess: true,
        isAccessDataStale:
          guild.ownerId !== identity.discordId &&
          ((lastDiscordSyncAt ?? updatedAt)?.getTime() ?? 0) < staleThreshold,
      }),
    );

    const result = sortGuildsByPreference(summaries, preferredIds);

    yield* Effect.all(
      [
        queue(identity, summaries, "guild-access-background"),
        ports.setCached(cacheKey, result, CACHE_TTL_SECONDS),
      ],
      { concurrency: "unbounded", discard: true },
    );

    return result;
  });

  return (identity: AuthenticatedIdentity) =>
    operation(identity).pipe(accountOrganizationOperation);
};
