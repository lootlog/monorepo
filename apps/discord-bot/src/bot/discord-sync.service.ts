import { makeInFlight } from "@lootlog/instrumentation/in-flight";
import { withAdapterSpan } from "@lootlog/instrumentation/operation";
import {
  type DiscordGuildSyncStatus,
  DISCORD_ADMINISTRATOR_PERMISSION,
} from "@lootlog/schema/discord";
import { TaggedError as TaggedErrorClass } from "effect/Schema";
import type {
  CanonicalRabbitEvent,
  CanonicalRabbitEventRoutingKey,
  GuildCreated,
  GuildDeleted,
  GuildRoleChanged,
  GuildRoleDeleted,
  GuildUpdated,
} from "@lootlog/protocol/rabbit/events";
import { RabbitRoutingKey as RoutingKey } from "@lootlog/protocol/rabbit/topology";
import { Clock, Effect, Schema, Semaphore } from "effect";
import {
  DiscordAPIError,
  type Client,
  type Guild,
  type GuildBasedChannel,
  type Role,
} from "discord.js";
import { ContextLogger } from "@lootlog/instrumentation";
import {
  type GuildSyncContext,
  type SyncableGuildChannel,
  channelPermissionsState,
  channelProjectionKey,
  channelSnapshot,
  isSyncableGuildChannel,
  syncStateFromContext,
  unavailableSyncState,
} from "./discord-channel-projection.js";
import { DiscordSdkReadFailure, discordSdkRead } from "./discord-sdk-read.js";
import type { EventPublisher } from "@lootlog/messaging";

type ChannelSource = "cache" | "rest";

type ResolveGuildResult =
  | { kind: "found"; guild: Guild }
  | { kind: "not_found"; lastError: string }
  | { kind: "failed"; cause: unknown };

export class DiscordSyncFailure extends TaggedErrorClass<
  DiscordSyncFailure,
  { readonly brand: unique symbol }
>()("DiscordSyncFailure", {
  operation: Schema.String,
  reason: Schema.String,
  cause: Schema.Unknown,
}) {}

const errorReason = (cause: unknown): string => {
  if (cause instanceof DiscordSdkReadFailure) return errorReason(cause.cause);

  if (cause instanceof DiscordSyncFailure) return cause.reason;

  return cause instanceof Error ? cause.message : String(cause);
};

const failure = (operation: string, cause: unknown) =>
  new DiscordSyncFailure({
    operation:
      cause instanceof DiscordSdkReadFailure
        ? `${operation}:${cause.operation}`
        : operation,
    reason: errorReason(cause),
    cause,
  });

const isGuildNotFoundError = (cause: unknown) =>
  cause instanceof DiscordAPIError &&
  [10_004, 50_001].includes(Number(cause.code));

const guildSnapshot = (guild: Guild): GuildUpdated => ({
  guildId: guild.id,
  name: guild.name,
  icon: guild.iconURL(),
  banner: guild.bannerURL({ size: 512, forceStatic: true }),
  ownerId: guild.ownerId,
});

const roleSnapshot = (role: Role): GuildCreated["roles"][number] => ({
  id: role.id,
  name: role.name,
  color: role.color,
  admin:
    (role.permissions.bitfield & DISCORD_ADMINISTRATOR_PERMISSION) ===
    DISCORD_ADMINISTRATOR_PERMISSION,
  position: role.position,
});

export const makeDiscordSync = (publisher: EventPublisher, client: Client) => {
  const logger = new ContextLogger("DiscordSync");
  const guildLocks = new Map<string, Semaphore.Semaphore>();

  const inFlightRefreshes = makeInFlight<
    CanonicalRabbitEvent<typeof RoutingKey.DISCORD_GUILD_CHANNELS_SYNCED>,
    DiscordSyncFailure
  >();

  const withGuildLock =
    (guildId: string) =>
    <A, E>(effect: Effect.Effect<A, E>) =>
      Effect.suspend(() => {
        let lock = guildLocks.get(guildId);

        if (!lock) {
          lock = Semaphore.makeUnsafe(1);
          guildLocks.set(guildId, lock);
        }

        return lock.withPermit(effect);
      });

  const publish = <Key extends CanonicalRabbitEventRoutingKey>(
    routingKey: Key,
    payload: CanonicalRabbitEvent<Key>,
  ) =>
    publisher.publish(routingKey, payload).pipe(
      Effect.mapError((cause) => failure(`publish:${routingKey}`, cause)),
      withAdapterSpan("DiscordSync_publish", "rabbitmq", { routingKey }),
    );

  const resolveGuild = (guildId: string): Effect.Effect<ResolveGuildResult> => {
    const cachedGuild = client.guilds.cache.get(guildId);

    if (cachedGuild) {
      return Effect.succeed({ kind: "found", guild: cachedGuild });
    }

    return discordSdkRead("fetchGuild", () =>
      client.guilds.fetch(guildId),
    ).pipe(
      Effect.map((guild): ResolveGuildResult => ({ kind: "found", guild })),
      Effect.catch((error) => {
        const cause = error.cause;

        return Effect.succeed(
          isGuildNotFoundError(cause)
            ? {
                kind: "not_found" as const,
                lastError: "Guild not found by Discord bot",
              }
            : { kind: "failed" as const, cause },
        );
      }),
    );
  };

  const createSyncContext = (
    guild: Guild,
    options: {
      source: ChannelSource;
      excludeChannelId?: string;
    },
  ) =>
    Effect.gen(function* () {
      const syncedAt = new Date(yield* Clock.currentTimeMillis).toISOString();

      const botMember =
        guild.members.me ??
        (yield* discordSdkRead("fetchBotMember", () =>
          guild.members.fetchMe(),
        ));

      const fetchedChannels =
        options.source === "cache"
          ? guild.channels.cache
          : yield* discordSdkRead("fetchGuildChannels", () =>
              guild.channels.fetch(undefined, { force: true }),
            );

      const channels = Array.from(fetchedChannels.values()).filter(
        (channel): channel is SyncableGuildChannel =>
          channel !== null &&
          isSyncableGuildChannel(channel) &&
          channel.id !== options.excludeChannelId,
      );

      return {
        botMember,
        syncedAt,
        channels,
        channelPermissions: channels.map((channel) =>
          channelPermissionsState(channel, botMember.user.id),
        ),
      } satisfies GuildSyncContext;
    });

  const liveSyncStatus = (
    guild: Guild,
    options: { source: ChannelSource; status?: DiscordGuildSyncStatus },
  ) =>
    createSyncContext(guild, { source: options.source }).pipe(
      Effect.map((context) =>
        syncStateFromContext(guild.id, context, { status: options.status }),
      ),
    );

  const guildChannelsPayload = (guild: Guild) =>
    createSyncContext(guild, { source: "rest" }).pipe(
      Effect.map(
        (
          context,
        ): CanonicalRabbitEvent<
          typeof RoutingKey.DISCORD_GUILD_CHANNELS_SYNCED
        > => ({
          guildId: guild.id,
          channels: context.channels
            .map((channel) =>
              channelSnapshot(
                channel,
                context.botMember.user.id,
                context.syncedAt,
              ),
            )
            .sort(
              (first, second) =>
                first.position - second.position ||
                first.name.localeCompare(second.name),
            ),
          syncState: syncStateFromContext(guild.id, context),
        }),
      ),
    );

  const loadGuildChannelsPayload = (guildId: string) =>
    Effect.gen(function* () {
      const resolved = yield* resolveGuild(guildId);

      if (resolved.kind === "failed") {
        return yield* failure("resolveGuild", resolved.cause);
      }

      if (resolved.kind === "not_found") {
        return {
          guildId,
          channels: [],
          syncState: unavailableSyncState(guildId, {
            status: "NOT_FOUND",
            lastError: resolved.lastError,
          }),
        } satisfies CanonicalRabbitEvent<
          typeof RoutingKey.DISCORD_GUILD_CHANNELS_SYNCED
        >;
      }

      return yield* guildChannelsPayload(resolved.guild).pipe(
        Effect.mapError((cause) => failure("loadGuildChannels", cause)),
      );
    });

  const coalescedGuildChannelsPayload = (guildId: string) =>
    inFlightRefreshes(guildId, loadGuildChannelsPayload(guildId));

  const publishSyncFailed = (guildId: string, cause: DiscordSyncFailure) =>
    Effect.gen(function* () {
      const state = unavailableSyncState(guildId, {
        status: "STALE",
        lastAttemptAt: new Date(yield* Clock.currentTimeMillis).toISOString(),
        lastError: `${cause.operation}: ${cause.reason}`,
      });

      yield* publish(RoutingKey.DISCORD_GUILD_CHANNELS_SYNC_FAILED, {
        guildId,
        status: state.status,
        lastAttemptAt: state.lastAttemptAt ?? state.updatedAt,
        lastError: state.lastError ?? cause.reason,
      } satisfies CanonicalRabbitEvent<
        typeof RoutingKey.DISCORD_GUILD_CHANNELS_SYNC_FAILED
      >);
    });

  const channelSync = <A>(
    guildId: string,
    effect: Effect.Effect<A, DiscordSyncFailure>,
  ) =>
    withGuildLock(guildId)(
      effect.pipe(
        Effect.tapError((cause) =>
          cause.operation.startsWith("publish:")
            ? Effect.void
            : publishSyncFailed(guildId, cause).pipe(Effect.ignore),
        ),
      ),
    );

  const handleClientReady = (readyClient: Client) =>
    Effect.gen(function* () {
      const guilds = readyClient.guilds.cache.filter(
        (guild) => guild.available,
      );

      logger.info(
        `Bot is ready and logged in as ${readyClient.user?.username ?? "unknown"}; publishing ${guilds.size} guild snapshots`,
      );

      yield* Effect.forEach(
        guilds.values(),
        (guild) =>
          publish(RoutingKey.GUILDS_UPDATE, guildSnapshot(guild)).pipe(
            Effect.catchCause((cause) =>
              Effect.logError(
                `Guild ${guild.id} snapshot was not published`,
                cause,
              ),
            ),
          ),
        { discard: true },
      );
    });

  const handleGuildCreate = (guild: Guild) =>
    Effect.gen(function* () {
      logger.info(
        `handleGuildCreate called for guild ${guild.id} (${guild.name}), owner: ${guild.ownerId}`,
      );

      const roles = yield* discordSdkRead("fetchGuildRoles", () =>
        guild.roles.fetch(),
      );

      yield* publish(RoutingKey.GUILDS_CREATE, {
        ...guildSnapshot(guild),
        roles: roles.map(roleSnapshot),
      } satisfies GuildCreated);
    }).pipe(
      Effect.mapError((cause) =>
        cause instanceof DiscordSyncFailure
          ? cause
          : failure("handleGuildCreate", cause),
      ),
    );

  const handleGuildUpdate = (oldGuild: Guild, newGuild: Guild) =>
    Effect.sync(() =>
      logger.info(
        `Guild ${oldGuild.name} has been updated to ${newGuild.name}`,
      ),
    ).pipe(
      Effect.andThen(
        publish(RoutingKey.GUILDS_UPDATE, guildSnapshot(newGuild)),
      ),
    );

  const handleGuildDelete = (guild: Guild) =>
    Effect.gen(function* () {
      logger.info(`Bot has been removed from guild ${guild.name}`);
      guildLocks.delete(guild.id);
      yield* publish(RoutingKey.GUILDS_DELETE, {
        guildId: guild.id,
      } satisfies GuildDeleted);

      const state = unavailableSyncState(guild.id, {
        status: "NOT_FOUND",
        lastError: "Bot no longer has access to this guild",
      });

      yield* publish(RoutingKey.DISCORD_GUILD_CHANNELS_SYNC_FAILED, {
        guildId: guild.id,
        status: state.status,
        lastAttemptAt:
          state.lastAttemptAt ??
          new Date(yield* Clock.currentTimeMillis).toISOString(),
        lastError: state.lastError ?? "Bot no longer has access to this guild",
      } satisfies CanonicalRabbitEvent<
        typeof RoutingKey.DISCORD_GUILD_CHANNELS_SYNC_FAILED
      >);
    });

  const publishStaleGuildSyncState = (guild: Guild) =>
    liveSyncStatus(guild, {
      source: "cache",
      status: "STALE",
    }).pipe(
      Effect.mapError((cause) => failure("buildGuildSyncStatus", cause)),
      Effect.flatMap((state) =>
        publish(RoutingKey.DISCORD_GUILD_SYNC_STATE_UPDATED, {
          guildId: guild.id,
          syncState: state,
        } satisfies CanonicalRabbitEvent<
          typeof RoutingKey.DISCORD_GUILD_SYNC_STATE_UPDATED
        >),
      ),
    );

  const rolePayload = (role: Role): GuildRoleChanged => ({
    guildId: role.guild.id,
    ...roleSnapshot(role),
  });

  const handleGuildRoleCreate = (role: Role) =>
    Effect.gen(function* () {
      logger.info(`Role ${role.name} has been created.`);
      yield* publish(RoutingKey.GUILDS_CREATE_ROLE, rolePayload(role));
      yield* publishStaleGuildSyncState(role.guild);
    });

  const handleGuildRoleUpdate = (oldRole: Role, newRole: Role) =>
    Effect.gen(function* () {
      logger.info(`Role ${oldRole.name} has been updated to ${newRole.name}`);
      yield* publish(RoutingKey.GUILDS_UPDATE_ROLE, rolePayload(newRole));
      yield* publishStaleGuildSyncState(newRole.guild);
    });

  const handleGuildRoleDelete = (role: Role) =>
    Effect.gen(function* () {
      logger.info(`Role ${role.name} has been deleted.`);
      yield* publish(RoutingKey.GUILDS_DELETE_ROLE, {
        guildId: role.guild.id,
        id: role.id,
      } satisfies GuildRoleDeleted);
      yield* publishStaleGuildSyncState(role.guild);
    });

  const contextWithChannel = (
    context: GuildSyncContext,
    channel: SyncableGuildChannel,
  ): GuildSyncContext =>
    context.channels.some((item) => item.id === channel.id)
      ? context
      : {
          ...context,
          channels: [...context.channels, channel],
          channelPermissions: [
            ...context.channelPermissions,
            channelPermissionsState(channel, context.botMember.user.id),
          ],
        };

  const snapshotFromContext = (
    channel: SyncableGuildChannel,
    context: GuildSyncContext,
  ) =>
    channelSnapshot(
      context.channels.find((item) => item.id === channel.id) ?? channel,
      context.botMember.user.id,
      context.syncedAt,
    );

  const publishChannelUpsert = (
    channel: SyncableGuildChannel,
    operation: "handleChannelCreate" | "handleChannelUpdate",
  ) =>
    channelSync(
      channel.guild.id,
      createSyncContext(channel.guild, { source: "cache" }).pipe(
        Effect.mapError((cause) => failure(operation, cause)),
        Effect.flatMap((initialContext) => {
          const context = contextWithChannel(initialContext, channel);

          return publish(RoutingKey.DISCORD_GUILD_CHANNEL_UPSERTED, {
            guildId: channel.guild.id,
            channel: snapshotFromContext(channel, context),
            syncState: syncStateFromContext(channel.guild.id, context),
          } satisfies CanonicalRabbitEvent<
            typeof RoutingKey.DISCORD_GUILD_CHANNEL_UPSERTED
          >);
        }),
      ),
    );

  const publishChannelDeletion = (
    channel: SyncableGuildChannel,
    operation: "handleChannelDelete" | "handleChannelUpdate",
  ) =>
    channelSync(
      channel.guild.id,
      createSyncContext(channel.guild, {
        source: "cache",
        excludeChannelId: channel.id,
      }).pipe(
        Effect.mapError((cause) => failure(operation, cause)),
        Effect.flatMap((context) =>
          publish(RoutingKey.DISCORD_GUILD_CHANNEL_DELETED, {
            guildId: channel.guild.id,
            channelId: channel.id,
            syncState: syncStateFromContext(channel.guild.id, context),
          } satisfies CanonicalRabbitEvent<
            typeof RoutingKey.DISCORD_GUILD_CHANNEL_DELETED
          >),
        ),
      ),
    );

  const handleChannelCreate = (channel: GuildBasedChannel) => {
    if (!isSyncableGuildChannel(channel)) return Effect.void;

    return publishChannelUpsert(channel, "handleChannelCreate");
  };

  const handleChannelUpdate = (
    oldChannel: GuildBasedChannel,
    newChannel: GuildBasedChannel,
  ) => {
    const hadSyncableType = isSyncableGuildChannel(oldChannel);
    const hasSyncableType = isSyncableGuildChannel(newChannel);

    if (hasSyncableType) {
      if (
        hadSyncableType &&
        channelProjectionKey(oldChannel) === channelProjectionKey(newChannel)
      ) {
        return Effect.void;
      }

      return publishChannelUpsert(newChannel, "handleChannelUpdate");
    }

    if (!hadSyncableType) return Effect.void;

    return publishChannelDeletion(oldChannel, "handleChannelUpdate");
  };

  const handleChannelDelete = (channel: GuildBasedChannel) => {
    if (!isSyncableGuildChannel(channel)) return Effect.void;

    return publishChannelDeletion(channel, "handleChannelDelete");
  };

  const withOperationSpan = <A, E>(
    operationId: string,
    effect: Effect.Effect<A, E>,
  ) => effect.pipe(withAdapterSpan(operationId, "discord-sdk"));

  return {
    handleClientReady: (readyClient: Client) =>
      withOperationSpan(
        "DiscordSync_handleClientReady",
        handleClientReady(readyClient),
      ),
    handleGuildCreate: (guild: Guild) =>
      withOperationSpan(
        "DiscordSync_handleGuildCreate",
        handleGuildCreate(guild),
      ),
    handleGuildUpdate: (oldGuild: Guild, newGuild: Guild) =>
      withOperationSpan(
        "DiscordSync_handleGuildUpdate",
        handleGuildUpdate(oldGuild, newGuild),
      ),
    handleGuildDelete: (guild: Guild) =>
      withOperationSpan(
        "DiscordSync_handleGuildDelete",
        handleGuildDelete(guild),
      ),
    handleGuildRoleCreate: (role: Role) =>
      withOperationSpan(
        "DiscordSync_handleGuildRoleCreate",
        handleGuildRoleCreate(role),
      ),
    handleGuildRoleUpdate: (oldRole: Role, newRole: Role) =>
      withOperationSpan(
        "DiscordSync_handleGuildRoleUpdate",
        handleGuildRoleUpdate(oldRole, newRole),
      ),
    handleGuildRoleDelete: (role: Role) =>
      withOperationSpan(
        "DiscordSync_handleGuildRoleDelete",
        handleGuildRoleDelete(role),
      ),
    handleChannelCreate: (channel: GuildBasedChannel) =>
      withOperationSpan(
        "DiscordSync_handleChannelCreate",
        handleChannelCreate(channel),
      ),
    handleChannelUpdate: (
      oldChannel: GuildBasedChannel,
      newChannel: GuildBasedChannel,
    ) =>
      withOperationSpan(
        "DiscordSync_handleChannelUpdate",
        handleChannelUpdate(oldChannel, newChannel),
      ),
    handleChannelDelete: (channel: GuildBasedChannel) =>
      withOperationSpan(
        "DiscordSync_handleChannelDelete",
        handleChannelDelete(channel),
      ),
    refreshGuildChannels: (guildId: string) =>
      withOperationSpan(
        "DiscordBotRefreshGuildChannels",
        coalescedGuildChannelsPayload(guildId),
      ),
  };
};

export type DiscordSync = ReturnType<typeof makeDiscordSync>;
