import { MessagingError } from "@lootlog/messaging";
import { afterEach, describe, expect, spyOn, test } from "bun:test";
import {
  ChannelType,
  DiscordAPIError,
  Client,
  Options,
  OverwriteType,
  type APIGuild,
  type APITextChannel,
  type APIChannel,
  type APIRole,
} from "discord.js";
import { Effect, Fiber } from "effect";
import { decodeRabbitEventJson } from "@lootlog/protocol/rabbit/events";
import { RabbitRoutingKey } from "@lootlog/protocol/rabbit/topology";
import { makeDiscordSync } from "../src/bot/discord-sync.service.js";

const guildId = "100000000000000001";

const botId = "100000000000000002";

const roleId = "100000000000000003";

const channelId = "100000000000000004";

const clients: Client[] = [];

afterEach(async () => {
  await Promise.all(clients.splice(0).map((client) => client.destroy()));
});

async function fixture(cacheMembers = true) {
  const client = new Client({
    intents: [],
    makeCache: Options.cacheWithLimits({
      GuildMemberManager: cacheMembers ? 200 : 0,
    }),
  });

  clients.push(client);

  const role: Pick<
    APIRole,
    | "id"
    | "name"
    | "color"
    | "position"
    | "permissions"
    | "hoist"
    | "managed"
    | "mentionable"
  > = {
    id: roleId,
    name: "Role",
    color: 0,
    position: 1,
    permissions: "0",
    hoist: false,
    managed: false,
    mentionable: false,
  };

  const user = {
    id: botId,
    username: "Bot",
    discriminator: "0",
    avatar: null,
    bot: true,
  };

  const guild: Pick<
    APIGuild,
    "id" | "name" | "icon" | "banner" | "owner_id" | "emojis" | "features"
  > & { roles: (typeof role)[] } = {
    id: guildId,
    name: "Guild",
    icon: null,
    banner: null,
    owner_id: guildId,
    roles: [{ ...role, id: guildId, name: "@everyone", position: 0 }],
    emojis: [],
    features: [],
  };

  const channel: Pick<
    APITextChannel,
    | "id"
    | "guild_id"
    | "name"
    | "position"
    | "parent_id"
    | "permission_overwrites"
    | "topic"
  > &
    Pick<APIChannel, "type"> = {
    id: channelId,
    guild_id: guildId,
    name: "general",
    type: ChannelType.GuildText,
    position: 0,
    parent_id: null,
    permission_overwrites: [],
  };

  let channels = [channel];
  const gatewayGuildIds = new Set<string>();
  const restCalls: string[] = [];
  let memberFetchError: Error | undefined;
  let channelsGate: Promise<void> | undefined;
  let channelsGateReached: (() => void) | undefined;
  spyOn(client.rest, "get").mockImplementation(async (route) => {
    restCalls.push(String(route));

    if (route === `/guilds/${guildId}/channels` && channelsGate) {
      channelsGateReached?.();
      await channelsGate;
    }

    const guildRoute = /^\/guilds\/(\d+)$/.exec(String(route));

    if (guildRoute?.[1] && gatewayGuildIds.has(guildRoute[1])) {
      return { ...guild, id: guildRoute[1], channels: [] };
    }

    if (route === `/guilds/${guildId}`) return guild;

    if (route === `/guilds/${guildId}/roles/${roleId}`) return role;

    if (route === `/guilds/${guildId}/roles`) return [guild.roles[0], role];

    if (route === `/guilds/${guildId}/channels`) return channels;

    if (route === `/guilds/${guildId}/members/${botId}`) {
      if (memberFetchError) throw memberFetchError;

      return {
        user,
        roles: [],
        joined_at: "2026-01-01T00:00:00.000Z",
        deaf: false,
        mute: false,
        flags: 0,
      };
    }

    if (route === `/users/${botId}`) return user;
    throw new Error(`Unexpected Discord REST route: ${route}`);
  });
  Object.defineProperty(client, "user", {
    value: await client.users.fetch(botId),
    configurable: true,
  });
  const events: { routingKey: string; payload: unknown }[] = [];
  let rejectedGuildId: string | undefined;

  const sync = makeDiscordSync(
    {
      publish: (routingKey, payload) =>
        Effect.suspend(() => {
          if (
            rejectedGuildId &&
            "guildId" in payload &&
            payload.guildId === rejectedGuildId
          ) {
            return Effect.fail(
              new MessagingError({
                operation: "publish",
                message: "Publisher confirm failed",
                cause: undefined,
              }),
            );
          }

          return Effect.sync(() => {
            const key = [
              RabbitRoutingKey.GUILDS_CREATE,
              RabbitRoutingKey.GUILDS_UPDATE,
              RabbitRoutingKey.GUILDS_DELETE,
              RabbitRoutingKey.GUILDS_CREATE_ROLE,
              RabbitRoutingKey.GUILDS_UPDATE_ROLE,
              RabbitRoutingKey.GUILDS_DELETE_ROLE,
              RabbitRoutingKey.DISCORD_GUILD_SYNC_STATE_UPDATED,
              RabbitRoutingKey.DISCORD_GUILD_CHANNEL_UPSERTED,
              RabbitRoutingKey.DISCORD_GUILD_CHANNEL_DELETED,
              RabbitRoutingKey.DISCORD_GUILD_CHANNELS_SYNC_FAILED,
            ].find((value) => value === routingKey);

            if (!key) throw new Error(`Unknown routing key: ${routingKey}`);
            events.push({
              routingKey,
              payload: decodeRabbitEventJson(key, JSON.stringify(payload)),
            });
          });
        }),
    },
    client,
  );

  const fetchGuild = () =>
    client.guilds.fetch({ guild: guildId, force: true, cache: false });

  const sdkGuild = await fetchGuild();

  const fetchChannel = async () => {
    const value = (await sdkGuild.channels.fetch()).get(channelId);

    if (!value) throw new Error("Missing channel");

    return value;
  };

  const refetchChannel = () => {
    sdkGuild.channels.cache.delete(channelId);
    client.channels.cache.delete(channelId);

    return fetchChannel();
  };

  return {
    client,
    guild,
    role,
    channel,
    sdkGuild,
    sync,
    events,
    fetchGuild,
    fetchChannel,
    refetchChannel,
    removeChannels: () => {
      channels = [];
    },
    restCalls,
    failMemberFetch: (error: Error | undefined) => {
      memberFetchError = error;
    },
    gateChannels: (gate: Promise<void>) => {
      const reached = Promise.withResolvers<void>();
      channelsGate = gate;
      channelsGateReached = reached.resolve;

      return reached.promise;
    },
    rejectPublishesFor: (id: string) => {
      rejectedGuildId = id;
    },
    announceGuild: async (id: string) => {
      gatewayGuildIds.add(id);
      await client.guilds.fetch({ guild: id, force: true });
    },
  };
}

const channelsRoute = `/guilds/${guildId}/channels`;

const missingAccessError = () =>
  new DiscordAPIError(
    { message: "Missing Access", code: 50001 },
    50001,
    403,
    "GET",
    `https://discord.com/api/v10/guilds/${guildId}/members/${botId}`,
    {},
  );

describe("Discord SDK to RabbitMQ contracts", () => {
  test("creates a guild without an icon and includes the SDK default role color", async () => {
    const f = await fixture();
    await Effect.runPromise(f.sync.handleGuildCreate(f.sdkGuild));
    expect(f.events).toContainEqual({
      routingKey: RabbitRoutingKey.GUILDS_CREATE,
      payload: {
        guildId,
        name: "Guild",
        icon: null,
        banner: null,
        ownerId: guildId,
        roles: [
          {
            id: guildId,
            name: "@everyone",
            color: 0,
            admin: false,
            position: 0,
          },
          { id: roleId, name: "Role", color: 0, admin: false, position: 1 },
        ],
      },
    });
  });

  test("publishes rename, icon and banner addition/removal and ownership changes", async () => {
    const f = await fixture();

    for (const image of [null, "a_12345678901234567890123456789012", null]) {
      f.guild.name = "testowankox";
      f.guild.icon = image;
      f.guild.banner = image;
      f.guild.owner_id = roleId;
      const updated = await f.fetchGuild();
      await Effect.runPromise(f.sync.handleGuildUpdate(updated));
      expect(f.events.at(-1)).toEqual({
        routingKey: RabbitRoutingKey.GUILDS_UPDATE,
        payload: {
          guildId,
          name: "testowankox",
          icon: updated.iconURL(),
          banner:
            image &&
            `https://cdn.discordapp.com/banners/${guildId}/${image}.webp?size=512`,
          ownerId: roleId,
        },
      });
    }

    await Effect.runPromise(f.sync.handleGuildDelete(f.sdkGuild));
    expect(f.events.slice(-2)).toEqual([
      { routingKey: RabbitRoutingKey.GUILDS_DELETE, payload: { guildId } },
      {
        routingKey: RabbitRoutingKey.DISCORD_GUILD_CHANNELS_SYNC_FAILED,
        payload: expect.objectContaining({ guildId, status: "NOT_FOUND" }),
      },
    ]);
  });

  test("publishes a snapshot of every known guild when the client is ready, past a failed one", async () => {
    const f = await fixture();
    const failingGuildId = "999999999999999999";
    f.guild.banner = "a_12345678901234567890123456789012";
    await f.announceGuild(failingGuildId);
    await f.announceGuild(guildId);
    f.rejectPublishesFor(failingGuildId);
    await Effect.runPromise(f.sync.handleClientReady(f.client));

    expect(f.events).toEqual([
      {
        routingKey: RabbitRoutingKey.GUILDS_UPDATE,
        payload: {
          guildId,
          name: "Guild",
          icon: null,
          banner: `https://cdn.discordapp.com/banners/${guildId}/a_12345678901234567890123456789012.webp?size=512`,
          ownerId: guildId,
        },
      },
    ]);
  });

  test("publishes role creation, edits, administrator removal and deletion", async () => {
    const f = await fixture();
    let previous = await f.sdkGuild.roles.fetch(roleId);

    if (!previous) throw new Error("Missing role");
    await Effect.runPromise(f.sync.handleGuildRoleCreate(previous));
    expect(f.events[0]?.payload).toEqual({
      guildId,
      id: roleId,
      name: "Role",
      color: 0,
      position: 1,
      admin: false,
    });

    for (const permissions of ["8", "0"]) {
      f.role.permissions = permissions;
      f.role.name = "Updated";
      f.role.color = 0xffffff;
      const { permissions: previousPermissions } = previous;
      const updated = await f.sdkGuild.roles.fetch(roleId, { force: true });

      if (!updated) throw new Error("Missing role");
      await Effect.runPromise(
        f.sync.handleGuildRoleUpdate(
          { permissions: previousPermissions },
          updated,
        ),
      );
      expect(f.events.at(-2)?.payload).toEqual({
        guildId,
        id: roleId,
        name: "Updated",
        color: 0xffffff,
        position: 1,
        admin: permissions === "8",
        previousAdmin: permissions !== "8",
      });
      previous = updated;
    }

    await Effect.runPromise(f.sync.handleGuildRoleDelete(previous));
    expect(f.events.at(-2)).toEqual({
      routingKey: RabbitRoutingKey.GUILDS_DELETE_ROLE,
      payload: { guildId, id: roleId },
    });
  });

  test("publishes text/announcement channels with nullable parents and permission state, then deletion", async () => {
    const f = await fixture();
    const original = await f.fetchChannel();
    await Effect.runPromise(f.sync.handleChannelCreate(original));
    expect(f.events.at(-1)?.payload).toEqual(
      expect.objectContaining({
        channel: expect.objectContaining({
          parentId: null,
          channelType: "GuildText",
          canView: false,
          canSend: false,
        }),
      }),
    );
    f.channel.type = ChannelType.GuildAnnouncement;
    f.channel.parent_id = roleId;
    f.channel.name = "announcements";
    const updated = await f.refetchChannel();
    await Effect.runPromise(f.sync.handleChannelUpdate(original, updated));
    expect(f.events.at(-1)?.payload).toEqual(
      expect.objectContaining({
        channel: expect.objectContaining({
          parentId: roleId,
          channelType: "GuildAnnouncement",
          name: "announcements",
        }),
      }),
    );
    f.removeChannels();
    await Effect.runPromise(f.sync.handleChannelDelete(updated));
    expect(f.events.at(-1)).toEqual({
      routingKey: RabbitRoutingKey.DISCORD_GUILD_CHANNEL_DELETED,
      payload: expect.objectContaining({ guildId, channelId }),
    });
  });

  test("returns a complete channel refresh accepted by the API event contract", async () => {
    const f = await fixture();

    const payload = await Effect.runPromise(
      f.sync.refreshGuildChannels(guildId),
    );

    expect(
      decodeRabbitEventJson(
        RabbitRoutingKey.DISCORD_GUILD_CHANNELS_SYNCED,
        JSON.stringify(payload),
      ),
    ).toEqual(
      expect.objectContaining({
        guildId,
        channels: [expect.objectContaining({ channelId, parentId: null })],
        syncState: expect.objectContaining({
          status: "SYNCED",
          channelCount: 1,
        }),
      }),
    );
  });

  test("reports unavailable guilds without inventing channel state", async () => {
    const f = await fixture();
    f.client.guilds.cache.clear();
    spyOn(f.client.rest, "get").mockRejectedValue(
      new DiscordAPIError(
        { message: "Unknown Guild", code: 10004 },
        10004,
        404,
        "GET",
        "https://discord.com/api/v10/guilds/unknown",
        {},
      ),
    );

    const payload = await Effect.runPromise(
      f.sync.refreshGuildChannels(guildId),
    );

    expect(
      decodeRabbitEventJson(
        RabbitRoutingKey.DISCORD_GUILD_CHANNELS_SYNCED,
        JSON.stringify(payload),
      ),
    ).toEqual(
      expect.objectContaining({
        guildId,
        channels: [],
        syncState: expect.objectContaining({
          status: "NOT_FOUND",
          lastSuccessAt: null,
        }),
      }),
    );
  });

  test("treats unavailable channel permissions as denied", async () => {
    const f = await fixture(false);
    const channel = await f.fetchChannel();
    expect(channel.permissionsFor(botId)).toBeNull();
    await Effect.runPromise(f.sync.handleChannelCreate(channel));
    expect(f.events.at(-1)?.payload).toEqual(
      expect.objectContaining({
        channel: expect.objectContaining({
          canView: false,
          canSend: false,
          hasRequiredPermissions: false,
          grantedPermissions: [],
        }),
      }),
    );
  });

  test("removes a previously synced channel when its type becomes unsupported", async () => {
    const f = await fixture();
    const original = await f.fetchChannel();
    f.channel.type = ChannelType.GuildVoice;
    const updated = await f.refetchChannel();
    await Effect.runPromise(f.sync.handleChannelUpdate(original, updated));
    expect(f.events.at(-1)).toEqual({
      routingKey: RabbitRoutingKey.DISCORD_GUILD_CHANNEL_DELETED,
      payload: expect.objectContaining({ guildId, channelId }),
    });
  });

  test("serves gateway channel events from the cache without a REST refetch", async () => {
    const f = await fixture();
    const channel = await f.fetchChannel();
    f.restCalls.length = 0;
    await Effect.runPromise(
      Effect.all(
        Array.from({ length: 5 }, () => f.sync.handleChannelCreate(channel)),
        { concurrency: "unbounded" },
      ),
    );
    await Effect.runPromise(f.sync.handleChannelDelete(channel));
    expect(f.restCalls.filter((route) => route === channelsRoute)).toEqual([]);
    expect(f.events.map((event) => event.routingKey)).toEqual([
      ...Array.from(
        { length: 5 },
        () => RabbitRoutingKey.DISCORD_GUILD_CHANNEL_UPSERTED,
      ),
      RabbitRoutingKey.DISCORD_GUILD_CHANNEL_DELETED,
    ]);
  });

  test("ignores channel updates that do not change the synced projection", async () => {
    const f = await fixture();
    const original = await f.fetchChannel();
    const sameProjection = await f.refetchChannel();
    await Effect.runPromise(
      f.sync.handleChannelUpdate(original, sameProjection),
    );
    expect(f.events).toEqual([]);
    f.channel.name = "renamed";
    const renamed = await f.refetchChannel();
    await Effect.runPromise(f.sync.handleChannelUpdate(original, renamed));
    expect(f.events.at(-1)?.payload).toEqual(
      expect.objectContaining({
        channel: expect.objectContaining({ name: "renamed" }),
      }),
    );
  });

  test("publishes a permission overwrite change but not a later change outside the projection", async () => {
    const f = await fixture();
    const original = await f.fetchChannel();

    f.channel.permission_overwrites = [
      { id: botId, type: OverwriteType.Member, allow: "3072", deny: "0" },
    ];
    const withOverwrite = await f.refetchChannel();

    await Effect.runPromise(
      f.sync.handleChannelUpdate(original, withOverwrite),
    );
    expect(f.events.at(-1)?.payload).toEqual(
      expect.objectContaining({
        channel: expect.objectContaining({ canView: true, canSend: true }),
      }),
    );

    f.channel.topic = "new topic";
    const retopicked = await f.refetchChannel();

    await Effect.runPromise(
      f.sync.handleChannelUpdate(withOverwrite, retopicked),
    );
    expect(f.events).toHaveLength(1);
  });

  test("keeps a coalesced refresh alive when the first caller is interrupted", async () => {
    const f = await fixture();
    let releaseChannels: (() => void) | undefined;

    const gate = new Promise<void>((resolve) => {
      releaseChannels = resolve;
    });

    const channelsRequested = f.gateChannels(gate);
    const leader = Effect.runFork(f.sync.refreshGuildChannels(guildId));
    await channelsRequested;

    const follower = Effect.runPromise(f.sync.refreshGuildChannels(guildId));
    await Effect.runPromise(Fiber.interrupt(leader));
    releaseChannels?.();
    await expect(follower).resolves.toEqual(
      expect.objectContaining({ channels: [expect.anything()] }),
    );
  });

  test("marks the projection stale if a role change cannot refresh bot permissions", async () => {
    const f = await fixture(false);
    const role = await f.sdkGuild.roles.fetch(roleId);

    if (!role) throw new Error("Missing role");
    f.failMemberFetch(missingAccessError());
    await expect(
      Effect.runPromise(f.sync.handleGuildRoleCreate(role)),
    ).rejects.toThrow();
    expect(f.events.at(-1)).toEqual({
      routingKey: RabbitRoutingKey.DISCORD_GUILD_CHANNELS_SYNC_FAILED,
      payload: expect.objectContaining({ guildId, status: "STALE" }),
    });
  });

  test("publishes guild removal after an in-progress channel update", async () => {
    const f = await fixture();
    const channel = await f.fetchChannel();
    const member = await f.sdkGuild.members.fetchMe();
    f.sdkGuild.members.cache.clear();
    const gate = Promise.withResolvers<void>();
    const started = Promise.withResolvers<void>();
    spyOn(f.sdkGuild.members, "fetchMe").mockImplementation(async () => {
      started.resolve();
      await gate.promise;

      return member;
    });
    const upsert = Effect.runPromise(f.sync.handleChannelCreate(channel));
    await started.promise;
    const removal = Effect.runPromise(f.sync.handleGuildDelete(f.sdkGuild));
    gate.resolve();
    await Promise.all([upsert, removal]);
    expect(f.events.map((event) => event.routingKey)).toEqual([
      RabbitRoutingKey.DISCORD_GUILD_CHANNEL_UPSERTED,
      RabbitRoutingKey.GUILDS_DELETE,
      RabbitRoutingKey.DISCORD_GUILD_CHANNELS_SYNC_FAILED,
    ]);
  });

  test("reports a failed gateway sync downstream and recovers on the next event", async () => {
    const f = await fixture(false);
    const channel = await f.fetchChannel();
    f.failMemberFetch(missingAccessError());
    await expect(
      Effect.runPromise(f.sync.handleChannelCreate(channel)),
    ).rejects.toThrow();
    expect(f.events.at(-1)).toEqual({
      routingKey: RabbitRoutingKey.DISCORD_GUILD_CHANNELS_SYNC_FAILED,
      payload: expect.objectContaining({
        guildId,
        status: "STALE",
        lastError: expect.stringContaining("Missing Access"),
      }),
    });
    f.failMemberFetch(undefined);
    await Effect.runPromise(f.sync.handleChannelCreate(channel));
    expect(f.events.at(-1)).toEqual({
      routingKey: RabbitRoutingKey.DISCORD_GUILD_CHANNEL_UPSERTED,
      payload: expect.objectContaining({
        syncState: expect.objectContaining({ status: "SYNCED" }),
      }),
    });
  });

  test("coalesces concurrent channel refreshes of one guild into a single REST read", async () => {
    const f = await fixture();
    f.restCalls.length = 0;

    const payloads = await Effect.runPromise(
      Effect.all(
        [
          f.sync.refreshGuildChannels(guildId),
          f.sync.refreshGuildChannels(guildId),
          f.sync.refreshGuildChannels(guildId),
        ],
        { concurrency: "unbounded" },
      ),
    );

    expect(f.restCalls.filter((route) => route === channelsRoute)).toEqual([
      channelsRoute,
    ]);
    expect(payloads.map((payload) => payload.channels.length)).toEqual([
      1, 1, 1,
    ]);
    f.restCalls.length = 0;
    await Effect.runPromise(f.sync.refreshGuildChannels(guildId));
    expect(f.restCalls.filter((route) => route === channelsRoute)).toEqual([
      channelsRoute,
    ]);
  });

  test("ignores unsupported channel types", async () => {
    const f = await fixture();
    f.channel.type = ChannelType.GuildVoice;
    const voice = await f.fetchChannel();
    await Effect.runPromise(f.sync.handleChannelCreate(voice));
    await Effect.runPromise(f.sync.handleChannelUpdate(voice, voice));
    await Effect.runPromise(f.sync.handleChannelDelete(voice));
    expect(f.events).toEqual([]);
  });
});
