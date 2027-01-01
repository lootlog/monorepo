import type { AdminGuild } from "@lootlog/schema/admin-guilds";
import { Link } from "@tanstack/react-router";
import { GuildStatusBadge } from "@/components/guild-status-badge";
import { SyncStatusBadge } from "@/components/sync-status-badge";
import { UserAvatar } from "@/components/user-avatar";
import { RESULT_TILE_LINK_CLASS, RESULT_TILES_CLASS } from "@/lib/list-classes";
import { formatDate } from "@/lib/format";
import { text } from "@/lib/messages";

export function GuildTiles({ guilds }: { guilds: ReadonlyArray<AdminGuild> }) {
  return (
    <ul className={RESULT_TILES_CLASS}>
      {guilds.map((guild) => (
        <li key={guild.id}>
          <Link
            to="/organizations/$guildId"
            params={{ guildId: guild.id }}
            className={RESULT_TILE_LINK_CLASS}
          >
            <span className="flex min-w-0 items-center gap-3">
              <UserAvatar name={guild.name} image={guild.icon} />
              <span className="grid min-w-0 flex-1">
                <span className="truncate text-sm font-medium">
                  {guild.name}
                </span>
                <span className="truncate text-xs text-muted-foreground">
                  {text.columnMembers}: {guild.activeMembers} ·{" "}
                  {formatDate(guild.createdAt)}
                </span>
              </span>
              <GuildStatusBadge status={guild.status} />
            </span>
            <SyncStatusBadge
              status={guild.syncStatus}
              hasRequiredPermissions={guild.hasRequiredPermissions}
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}
