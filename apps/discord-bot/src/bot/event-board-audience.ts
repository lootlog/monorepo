import { Effect } from "effect";
import { ChannelType, PermissionFlagsBits, type Client } from "discord.js";
import { eventDigest } from "#src/commands/event-digest";
import { LootlogClient } from "#src/commands/lootlog-client";

async function channelReaders(
  client: Client,
  guildId: string,
  channelId: string,
) {
  const channel = await client.channels.fetch(channelId, { force: true });

  if (channel?.type !== ChannelType.GuildText || channel.guildId !== guildId)
    return;
  const guild = await client.guilds.fetch({ guild: guildId, force: true });
  await guild.roles.fetch();
  const members = await guild.members.list({ limit: 1000, cache: false });

  if (!members.size || members.size >= 1000 || !members.has(guild.ownerId))
    return;
  const readers: string[] = [];

  for (const member of members.values()) {
    if (member.id === client.user?.id) continue;
    const permissions = channel.permissionsFor(member);

    if (!permissions) return;

    if (!permissions.has(PermissionFlagsBits.ViewChannel)) continue;

    if (member.user.bot || readers.length >= 8) return;
    readers.push(member.id);
  }

  return readers;
}

export const sharedEventDigest = Effect.fn("discord.sharedEventDigest")(
  function* (
    client: Client,
    board: {
      guildId: string;
      channelId: string;
      ownerDiscordId: string;
      world?: string;
      kind: string;
    },
    now: number,
  ) {
    const lootlog = yield* LootlogClient;

    const readers = yield* Effect.tryPromise(() =>
      channelReaders(client, board.guildId, board.channelId),
    );

    if (!readers?.includes(board.ownerDiscordId)) return;

    const messages = yield* Effect.forEach(
      readers,
      (id) =>
        Effect.gen(function* () {
          const member = yield* lootlog.member(board.guildId, id);
          const events = yield* member.api.listGuildEvents;

          const active = events.filter(
            (event) =>
              event.active &&
              event.status === "PUBLISHED" &&
              (!board.world || board.world === event.world),
          );

          if (active.length !== 1 || !active[0]) return;
          const event = active[0];

          const body = yield* eventDigest(
            member,
            event,
            board.kind === "event-audit",
            now,
          );

          return {
            id: JSON.stringify([
              event.id,
              event.heroNpcs.map((hero) => hero.id).sort(),
            ]),
            body,
          };
        }),
      { concurrency: 2 },
    );

    const first = messages[0];

    if (
      first &&
      messages.every((m) => m?.id === first.id && m.body === first.body)
    )
      return first.body;
  },
);
