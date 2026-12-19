import { Effect } from "effect";
import { and, eq, inArray } from "drizzle-orm";
import { canManageOwnPartyGathering } from "@lootlog/domain/npc-permissions";
import { canReadChatNpcSource } from "#src/chat/chat-npc-visibility";
import {
  activeGuildMemberJoin,
  guildAccessById,
  guildRoleColumns,
} from "#src/members/member-access-query";
import type { ApiDatabase } from "#src/database/drizzle/database";
import {
  guildTable,
  memberTable,
  memberToRoleTable,
  roleTable,
} from "#src/database/drizzle/organization.schema";
import type { ReadyRoomAggregate } from "./ready-room.types.js";
import { operationalGuild } from "#src/guilds/organization-operational";

export const readyRoomSourceVisibility = Effect.fn("readyRoomSourceVisibility")(
  function* (
    database: typeof ApiDatabase.Service,
    discordId: string,
    guildIds: ReadonlyArray<string>,
  ) {
    if (guildIds.length === 0)
      return (_room: ReadyRoomAggregate): string[] => [];

    const rows = yield* database
      .select({
        guildId: guildTable.id,
        ownerId: guildTable.ownerId,
        role: guildRoleColumns,
      })
      .from(guildTable)
      .leftJoin(memberTable, activeGuildMemberJoin(discordId))
      .leftJoin(memberToRoleTable, eq(memberToRoleTable.A, memberTable.id))
      .leftJoin(roleTable, eq(memberToRoleTable.B, roleTable.id))
      .where(and(inArray(guildTable.id, [...guildIds]), operationalGuild));

    const access = guildAccessById(rows, discordId);

    return (room: ReadyRoomAggregate): string[] =>
      room.guildIds.filter((guildId) => {
        const guild = access.get(guildId);

        if (!guild) return false;

        return (
          guild.administers ||
          canManageOwnPartyGathering(
            guild.roles,
            room.organizerDiscordId,
            discordId,
          ) ||
          canReadChatNpcSource(guild.roles, room.npc)
        );
      });
  },
);
