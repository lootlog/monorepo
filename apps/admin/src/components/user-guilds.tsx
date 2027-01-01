import type { AdminUserGuild } from "@lootlog/schema/admin-guilds";
import { Badge } from "@lootlog/ui/components/badge";
import { EmptyState } from "@lootlog/ui/components/empty-state";
import { Link } from "@tanstack/react-router";
import { Building2 } from "lucide-react";
import { GuildStatusBadge } from "@/components/guild-status-badge";
import { UserAvatar } from "@/components/user-avatar";
import { memberTypeText, text } from "@/lib/messages";

export function UserGuilds({
  guilds,
}: {
  guilds: ReadonlyArray<AdminUserGuild>;
}) {
  if (guilds.length === 0)
    return <EmptyState compact icon={Building2} title={text.userGuildsEmpty} />;

  return (
    <ul className="grid gap-2 md:grid-cols-2">
      {guilds.map((guild) => (
        <li key={guild.id}>
          <Link
            to="/organizations/$guildId"
            params={{ guildId: guild.id }}
            className="flex min-w-0 items-center gap-3 rounded-lg border border-border p-3 focus-ring hover:bg-secondary/40"
          >
            <UserAvatar name={guild.name} image={guild.icon} />
            <span className="grid min-w-0 flex-1">
              <span className="truncate font-medium">{guild.name}</span>
              <span className="truncate text-xs text-muted-foreground">
                {memberTypeText[guild.memberType]}
              </span>
            </span>
            <span className="flex flex-wrap justify-end gap-1.5">
              <GuildStatusBadge status={guild.status} />
              {guild.memberActive ? null : (
                <Badge variant="secondary">{text.memberInactive}</Badge>
              )}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
