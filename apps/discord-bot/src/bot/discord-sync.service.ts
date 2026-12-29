import { makeInFlight } from "@lootlog/instrumentation/in-flight";
import { withAdapterSpan } from "@lootlog/instrumentation/operation";
import {
  type DiscordGuildChannel,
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
  type SyncableGuildChannel,
  cachedGuildState,
  sameChannelProjection,
  channelSnapshot,
  isSyncableGuildChannel,
  syncState,
  unavailableSyncState,
} from "./discord-channel-projection.js";
import { DiscordSdkReadFailure, discordSdkRead } from "./discord-sdk-read.js";
import type { EventPublisher } from "@lootlog/messaging";

const readBotMember = (guild: Guild) =>
  guild.members.me
    ? Effect.succeed(guild.members.me)
    : discordSdkRead("fetchBotMember", () => guild.members.fetchMe());

class DiscordSyncFailure extends TaggedErrorClass<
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

const hasDiscordAdministrator = ({ permissions }: Pick<Role, "permissions">) =>
  (permissions.bitfield & DISCORD_ADMINISTRATOR_PERMISSION) ===
  DISCORD_ADMINISTRATOR_PERMISSION;

const roleSnapshot = (role: Role): GuildCreated["roles"][number] => ({
  id: role.id,
  name: role.name,
  color: role.color,
  admin: hasDiscordAdministrator(role),
  position: role.position,
});

export const makeDiscordSync = (publisher: EventPublisher, client: Client) => {
  const logger = new ContextLogger("DiscordSync");

  const guildLocks = new Map<
    string,
    { semaphore: Semaphore.Semaphore; users: number }
  >();

  const inFlightRefreshes = makeInFlight<
    CanonicalRabbitEvent<typeof RoutingKey.DISCORD_GUILD_CHANNELS_SYNCED>,
    DiscordSyncFailure
  >();

  const withGuildLock =
    (guildId: string) =>
    <A, E>(effect: Effect.Effect<A, E>) =>
      Effect.acquireUseRelease(
        Effect.sync(() => {
          const lock = guildLocks.get(guildId) ?? {
            semaphore: Semaphore.makeUnsafe(1),
            users: 0,
          };

          if (lock.users++ === 0) guildLocks.set(guildId, lock);

          return lock;
        }),
        (lock) => lock.semaphore.withPermit(effect),
        (lock) =>
          Effect.sync(() => {
            if (--lock.users === 0) guildLocks.delete(guildId);
          }),
      );

  const publish = <Key extends CanonicalRabbitEventRoutingKey>(
    routingKey: Key,
    payload: CanonicalRabbitEvent<Key>,
  ) =>
    publisher.publish(routingKey, payload).pipe(
      Effect.mapError((cause) => failure(`publish:${routingKey}`, cause)),
      withAdapterSpan("DiscordSync_publish", "rabbitmq", { routingKey }),
    );

  const loadGuildChannelsPayload = Effect.fnUntraced(function* (
    guildId: string,
  ) {
    const guild =
      client.guilds.cache.get(guildId) ??
      (yield* discordSdkRead("fetchGuild", () =>
        client.guilds.fetch(guildId),
      ).pipe(
        Effect.catch((error) =>
          isGuildNotFoundError(error.cause)
            ? Effect.succeed(null)
            : Effect.fail(failure("resolveGuild", error)),
        ),
      ));

    const syncedAt = new Date(yield* Clock.currentTimeMillis).toISOString();

    if (!guild)
      return {
        guildId,
        channels: [],
        syncState: unavailableSyncState(guildId, syncedAt),
      };

    const member = yield* readBotMember(guild).pipe(
      Effect.mapError((cause) => failure("loadGuildChannels", cause)),
    );

    const fetched = yield* discordSdkRead("fetchGuildChannels", () =>
      guild.channels.fetch(),
    ).pipe(Effect.mapError((cause) => failure("loadGuildChannels", cause)));

    const channels: DiscordGuildChannel[] = [];
    let selectable = 0;

    for (const channel of fetched.values()) {
      if (!channel || !isSyncableGuildChannel(channel)) continue;
      const snapshot = channelSnapshot(channel, member.user.id, syncedAt);
      channels.push(snapshot);

      if (snapshot.hasRequiredPermissions) selectable++;
    }

    channels.sort(
      (a, b) => a.position - b.position || a.name.localeCompare(b.name),
    );

    return {
      guildId,
      channels,
      syncState: syncState(member, syncedAt, channels.length, selectable),
    };
  });

  const publishSyncFailed = Effect.fnUntraced(function* (
    guildId: string,
    status: "STALE" | "NOT_FOUND",
    lastError: string,
  ) {
    yield* publish(RoutingKey.DISCORD_GUILD_CHANNELS_SYNC_FAILED, {
      guildId,
      status,
      lastAttemptAt: new Date(yield* Clock.currentTimeMillis).toISOString(),
      lastError,
    });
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
            : publishSyncFailed(
                guildId,
                "STALE",
                `${cause.operation}: ${cause.reason}`,
              ).pipe(Effect.ignore),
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
          withGuildLock(guild.id)(
            Effect.suspend(() =>
              readyClient.guilds.cache.get(guild.id) === guild &&
              guild.available
                ? publish(RoutingKey.GUILDS_UPDATE, guildSnapshot(guild))
                : Effect.void,
            ),
          ).pipe(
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

  const handleGuildDelete = (guild: Guild) =>
    Effect.gen(function* () {
      yield* publish(RoutingKey.GUILDS_DELETE, {
        guildId: guild.id,
      } satisfies GuildDeleted);

      yield* publishSyncFailed(
        guild.id,
        "NOT_FOUND",
        "Bot no longer has access to this guild",
      );
    });

  const publishStaleGuildSyncState = Effect.fnUntraced(function* (
    guild: Guild,
  ) {
    const member = yield* readBotMember(guild).pipe(
      Effect.mapError((cause) => failure("buildGuildSyncStatus", cause)),
    );

    const syncedAt = new Date(yield* Clock.currentTimeMillis).toISOString();
    yield* publish(RoutingKey.DISCORD_GUILD_SYNC_STATE_UPDATED, {
      guildId: guild.id,
      syncState: cachedGuildState(member, syncedAt),
    });
  });

  const rolePayload = (role: Role): GuildRoleChanged => ({
    guildId: role.guild.id,
    ...roleSnapshot(role),
  });

  const publishRoleChange = (
    role: Role,
    event: Effect.Effect<void, DiscordSyncFailure>,
  ) =>
    channelSync(
      role.guild.id,
      event.pipe(Effect.andThen(() => publishStaleGuildSyncState(role.guild))),
    );

  const publishChannelChange = (
    channel: SyncableGuildChannel,
    operation:
      | "handleChannelCreate"
      | "handleChannelUpdate"
      | "handleChannelDelete",
    deleted: boolean,
  ) =>
    channelSync(
      channel.guild.id,
      Effect.gen(function* () {
        const guildId = channel.guild.id;

        const member = yield* readBotMember(channel.guild).pipe(
          Effect.mapError((cause) => failure(operation, cause)),
        );

        const syncedAt = new Date(yield* Clock.currentTimeMillis).toISOString();

        if (deleted) {
          return yield* publish(RoutingKey.DISCORD_GUILD_CHANNEL_DELETED, {
            guildId,
            channelId: channel.id,
            syncState: cachedGuildState(member, syncedAt, { id: channel.id }),
          });
        }

        const snapshot = channelSnapshot(channel, member.user.id, syncedAt);
        yield* publish(RoutingKey.DISCORD_GUILD_CHANNEL_UPSERTED, {
          guildId,
          channel: snapshot,
          syncState: cachedGuildState(member, syncedAt, {
            id: channel.id,
            snapshot,
          }),
        });
      }),
    );

  const handleChannelCreate = (channel: GuildBasedChannel) => {
    if (!isSyncableGuildChannel(channel)) return Effect.void;

    return publishChannelChange(channel, "handleChannelCreate", false);
  };

  const handleChannelUpdate = (
    oldChannel: GuildBasedChannel,
    newChannel: GuildBasedChannel,
  ) => {
    const hadSyncableType = isSyncableGuildChannel(oldChannel);
    const hasSyncableType = isSyncableGuildChannel(newChannel);

    if (hasSyncableType) {
      if (hadSyncableType && sameChannelProjection(oldChannel, newChannel)) {
        return Effect.void;
      }

      return publishChannelChange(newChannel, "handleChannelUpdate", false);
    }

    if (!hadSyncableType) return Effect.void;

    return publishChannelChange(oldChannel, "handleChannelUpdate", true);
  };

  const handleChannelDelete = (channel: GuildBasedChannel) => {
    if (!isSyncableGuildChannel(channel)) return Effect.void;

    return publishChannelChange(channel, "handleChannelDelete", true);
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
        withGuildLock(guild.id)(handleGuildCreate(guild)),
      ),
    handleGuildUpdate: (newGuild: Guild) =>
      withOperationSpan(
        "DiscordSync_handleGuildUpdate",
        withGuildLock(newGuild.id)(
          publish(RoutingKey.GUILDS_UPDATE, guildSnapshot(newGuild)),
        ),
      ),
    handleGuildDelete: (guild: Guild) =>
      withOperationSpan(
        "DiscordSync_handleGuildDelete",
        withGuildLock(guild.id)(handleGuildDelete(guild)),
      ),
    handleGuildRoleCreate: (role: Role) =>
      withOperationSpan(
        "DiscordSync_handleGuildRoleCreate",
        publishRoleChange(
          role,
          publish(RoutingKey.GUILDS_CREATE_ROLE, rolePayload(role)),
        ),
      ),
    handleGuildRoleUpdate: (previous: Pick<Role, "permissions">, role: Role) =>
      withOperationSpan(
        "DiscordSync_handleGuildRoleUpdate",
        publishRoleChange(
          role,
          publish(RoutingKey.GUILDS_UPDATE_ROLE, {
            ...rolePayload(role),
            previousAdmin: hasDiscordAdministrator(previous),
          } satisfies GuildRoleChanged),
        ),
      ),
    handleGuildRoleDelete: (role: Role) =>
      withOperationSpan(
        "DiscordSync_handleGuildRoleDelete",
        publishRoleChange(
          role,
          publish(RoutingKey.GUILDS_DELETE_ROLE, {
            guildId: role.guild.id,
            id: role.id,
          } satisfies GuildRoleDeleted),
        ),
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
        inFlightRefreshes(guildId, loadGuildChannelsPayload(guildId)),
      ),
  };
};

export type DiscordSync = ReturnType<typeof makeDiscordSync>;
