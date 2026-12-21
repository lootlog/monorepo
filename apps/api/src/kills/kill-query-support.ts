import { buildLootVisibilityCacheRoles } from "#src/loots/loot-visibility-cache";
import type { AccessPolicy } from "@lootlog/domain/access-policy";
import { Capability } from "@lootlog/schema/permissions";
import { stableJsonCacheKey } from "@lootlog/schema/stable-json";
import type { Effect, Schema } from "effect";
import type { GuildRole } from "#src/members/member-access-query";
import type { roleTable } from "#src/database/drizzle/organization.schema";
import type { StaleJson } from "#src/redis/stale-json-cache";

export type KillQueryRole = typeof roleTable.$inferSelect;

export interface KillQueryCache {
  readonly getOrSet: <S extends Schema.ConstraintDecoder<unknown>>(
    key: string,
    schema: S,
    load: Effect.Effect<S["Type"], unknown>,
    ttlSeconds: number,
    scopes: readonly string[],
  ) => Effect.Effect<S["Type"], unknown>;
}

export interface StaleKillQueryCache {
  readonly getOrSetStale: <S extends Schema.ConstraintDecoder<unknown>>(
    key: string,
    schema: S,
    load: Effect.Effect<S["Type"], unknown>,
    freshSeconds: number,
  ) => Effect.Effect<StaleJson<S["Type"]>, unknown>;
}

export const buildKillQueryCacheKey = <Params extends object>(
  scope: string,
  ownerId: string,
  params: Params,
) => `kill-stats:${scope}:${ownerId}:${stableJsonCacheKey(params)}`;

export const readableRoles = <Role extends GuildRole>(
  roles: ReadonlyArray<Role>,
) =>
  roles.filter((role) =>
    role.permissions.includes(Capability.LOOTLOG_LOOTS_READ),
  );

export const visibilityFilter = (
  accessPolicy: AccessPolicy,
  roles: ReadonlyArray<GuildRole>,
) => (accessPolicy.allows(Capability.OWNER) ? {} : { roles });

export const visibilityCacheScope = (
  accessPolicy: AccessPolicy,
  roles: ReadonlyArray<KillQueryRole>,
) =>
  accessPolicy.allows(Capability.OWNER)
    ? { administrativeUser: true }
    : {
        visibilityVersion: 2,
        administrativeUser: false,
        roles: buildLootVisibilityCacheRoles(roles),
      };

export const cachedKillQuery = <
  S extends Schema.ConstraintDecoder<unknown>,
>(options: {
  readonly cache: KillQueryCache;
  readonly key: string;
  readonly scopes: readonly string[];
  readonly schema: S;
  readonly load: Effect.Effect<S["Type"], unknown>;
}) =>
  options.cache.getOrSet(
    options.key,
    options.schema,
    options.load,
    30,
    options.scopes,
  );

const GUILD_KILL_STATS_FRESH_SECONDS = 3_600;

export const cachedStaleKillQuery = <
  S extends Schema.ConstraintDecoder<unknown>,
>(options: {
  readonly cache: StaleKillQueryCache;
  readonly key: string;
  readonly schema: S;
  readonly load: Effect.Effect<S["Type"], unknown>;
}) =>
  options.cache.getOrSetStale(
    options.key,
    options.schema,
    options.load,
    GUILD_KILL_STATS_FRESH_SECONDS,
  );
