import type { GuildSummary } from "./accessible-guilds.data-layer.js";
import { readGuildOrderPreference } from "./guild-order-query.js";
import { sortGuildsByPreference } from "./guild-order.js";
import { roleGrantsAny } from "#src/members/member-access-query";
import { requestApiKeyAccess } from "#src/runtime/auth/forward-auth-identity";
import { and, eq, inArray, exists } from "drizzle-orm";
import { Clock, Effect } from "effect";
import type { RESTAPIPartialCurrentUserGuild } from "discord-api-types/v10";
import { Capability } from "@lootlog/schema/permissions";
import type { RuntimeEnvironment } from "@lootlog/schema/runtime-environment";
import type { ApiDatabase } from "#src/database/drizzle/database";
import {
  guildTable,
  memberTable,
  memberToRoleTable,
  roleTable,
} from "#src/database/drizzle/organization.schema";
import { isDiscordAdministrator } from "#src/discord/is-discord-administrator";
import { getMemberCacheSoftTtl } from "#src/members/member-cache";
import { MEMBER_REFRESH_PRIORITY } from "#src/members/member-refresh-queue";
import type { makeMemberRemoval } from "#src/members/member-removal.operations";
import {
  ApplicationError,
  ApplicationErrorKind,
} from "@lootlog/protocol/http/errors";
import {
  type AuthenticatedIdentity,
  accountOrganizationOperation,
} from "./account-organization-data.js";
import { operationalGuild } from "#src/guilds/organization-operational";

type MemberRemovalError = Effect.Error<
  ReturnType<
    ReturnType<
      typeof makeMemberRemoval
    >["deactivateMembersMissingFromDiscordGuilds"]
  >
>;

export interface CurrentUserGuildPorts {
  readonly accessibleFallback: (
    identity: AuthenticatedIdentity,
  ) => Effect.Effect<ReadonlyArray<GuildSummary>, unknown>;
  readonly deactivateMissing: (options: {
    readonly discordId: string;
    readonly userId: string;
    readonly activeDiscordGuildIds: ReadonlyArray<string>;
  }) => Effect.Effect<void, MemberRemovalError>;
  readonly discordGuilds: (
    identity: AuthenticatedIdentity,
    options: { readonly refresh: boolean },
  ) => Effect.Effect<
    {
      readonly guilds: ReadonlyArray<RESTAPIPartialCurrentUserGuild>;
      readonly fresh: boolean;
      readonly stale: boolean;
    },
    unknown
  >;
  readonly queueMember: (options: {
    readonly discordId: string;
    readonly guildId: string;
    readonly userId: string;
    readonly priority: number;
    readonly reason: string;
  }) => Effect.Effect<void, unknown>;
  readonly refreshMember: (options: {
    readonly discordId: string;
    readonly guildId: string;
    readonly userId: string;
    readonly priority: number;
    readonly reason: string;
  }) => Effect.Effect<void, unknown>;
}

const fallbackEligible = (error: unknown) => {
  if (!(error instanceof ApplicationError)) return false;

  return (
    error.kind === ApplicationErrorKind.RATE_LIMITED ||
    error.kind === ApplicationErrorKind.TIMEOUT ||
    error.kind === ApplicationErrorKind.DEPENDENCY_UNAVAILABLE ||
    error.kind === ApplicationErrorKind.INTERNAL
  );
};

export const makeCurrentUserGuilds = (
  database: typeof ApiDatabase.Service,
  ports: CurrentUserGuildPorts,
  environment: RuntimeEnvironment,
) => {
  const readMembers = (discordId: string, guildIds: string[]) =>
    database
      .select({
        guildId: memberTable.guildId,
        active: memberTable.active,
        lastDiscordSyncAt: memberTable.lastDiscordSyncAt,
        updatedAt: memberTable.updatedAt,
        hasAccess: exists(
          database
            .select({ id: roleTable.id })
            .from(memberToRoleTable)
            .innerJoin(roleTable, eq(memberToRoleTable.B, roleTable.id))
            .where(
              and(
                eq(memberToRoleTable.A, memberTable.id),
                roleGrantsAny([Capability.LOOTLOG_ACCESS]),
              ),
            ),
        ),
      })
      .from(memberTable)
      .where(
        and(
          eq(memberTable.userId, discordId),
          inArray(memberTable.guildId, guildIds),
        ),
      )
      .pipe(
        Effect.map(
          (members) =>
            new Map(members.map((member) => [member.guildId, member])),
        ),
      );

  const operation = Effect.fn("getCurrentUserGuilds")(function* (
    identity: AuthenticatedIdentity,
    refresh: boolean,
  ) {
    if (yield* requestApiKeyAccess)
      return yield* ports.accessibleFallback(identity);

    const discordGuilds = yield* ports
      .discordGuilds(identity, { refresh })
      .pipe(
        Effect.map((result) => ({ kind: "discord" as const, ...result })),
        Effect.catchIf(fallbackEligible, () =>
          ports.accessibleFallback(identity).pipe(
            Effect.map((guilds) => ({
              kind: "fallback" as const,
              guilds: guilds.map((guild) => ({
                ...guild,
                isAccessDataStale: true,
              })),
            })),
          ),
        ),
      );

    if (discordGuilds.kind === "fallback") return discordGuilds.guilds;
    const apiGuilds = discordGuilds.guilds;
    const discordGuildIds = apiGuilds.map(({ id }) => id);

    if (discordGuilds.fresh) {
      yield* ports.deactivateMissing({
        ...identity,
        activeDiscordGuildIds: discordGuildIds,
      });
    }

    if (discordGuildIds.length === 0) return [];

    const guilds = yield* database
      .select()
      .from(guildTable)
      .where(and(inArray(guildTable.id, discordGuildIds), operationalGuild));

    if (!guilds.length) return [];
    const guildIds = guilds.map(({ id }) => id);
    const memberByGuild = yield* readMembers(identity.discordId, guildIds);

    const staleThreshold =
      (yield* Clock.currentTimeMillis) - getMemberCacheSoftTtl(environment);

    const discordById = new Map(apiGuilds.map((guild) => [guild.id, guild]));

    const candidates = guilds
      .flatMap((guild) => {
        const member = memberByGuild.get(guild.id);
        const lastSync = member?.lastDiscordSyncAt ?? member?.updatedAt;

        if (
          member?.active &&
          lastSync &&
          lastSync.getTime() >= staleThreshold
        ) {
          return [];
        }

        const hasAccess = member?.active && member.hasAccess;

        const discordGuild = discordById.get(guild.id);

        const privileged = Boolean(
          discordGuild &&
          (discordGuild.owner || isDiscordAdministrator(discordGuild)),
        );

        return [
          {
            guildId: guild.id,
            grantsAccessOnRefresh: !hasAccess,
            rank: !member ? 0 : !hasAccess ? 1 : privileged ? 2 : 3,
          },
        ];
      })
      .sort(
        (left, right) =>
          left.rank - right.rank || left.guildId.localeCompare(right.guildId),
      );

    let immediate = 0;

    for (const candidate of candidates) {
      if (candidate.grantsAccessOnRefresh && immediate < 2) {
        immediate += 1;
        yield* ports.refreshMember({
          ...identity,
          guildId: candidate.guildId,
          priority: MEMBER_REFRESH_PRIORITY.CONNECT,
          reason: "guild-connect",
        });
      } else {
        yield* ports.queueMember({
          ...identity,
          guildId: candidate.guildId,
          priority: MEMBER_REFRESH_PRIORITY.BACKGROUND,
          reason: "guild-connect-background",
        });
      }
    }

    const refreshedByGuild =
      candidates.length > 0
        ? yield* readMembers(identity.discordId, guildIds)
        : memberByGuild;

    const summaries = guilds.map((guild): GuildSummary => {
      const member = refreshedByGuild.get(guild.id);
      const owner = guild.ownerId === identity.discordId;
      const lastSync = member?.lastDiscordSyncAt ?? member?.updatedAt;

      return {
        id: guild.id,
        name: guild.name,
        icon: guild.icon,
        vanityUrl: guild.vanityUrl,
        ownerId: guild.ownerId,
        publicStatsCardEnabled: guild.publicStatsCardEnabled,
        hasLootlogAccess: owner || Boolean(member?.active && member.hasAccess),
        isAccessDataStale: Boolean(
          discordGuilds.stale ||
          (!owner && (!lastSync || lastSync.getTime() < staleThreshold)),
        ),
      };
    });

    const preferredIds = yield* readGuildOrderPreference(
      database,
      identity.userId,
    );

    return sortGuildsByPreference(summaries, preferredIds);
  });

  return (identity: AuthenticatedIdentity, refresh = false) =>
    operation(identity, refresh).pipe(accountOrganizationOperation);
};
