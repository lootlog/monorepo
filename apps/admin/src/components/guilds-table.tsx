import type { AdminGuild } from "@lootlog/schema/admin-guilds";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@lootlog/ui/components/table";
import { TextLink } from "@lootlog/ui/components/text-link";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { GuildStatusBadge } from "@/components/guild-status-badge";
import { GuildTiles } from "@/components/guild-tiles";
import { SyncStatusBadge } from "@/components/sync-status-badge";
import { UserAvatar } from "@/components/user-avatar";
import { formatDate } from "@/lib/format";
import { RESULT_NAME_LINK_CLASS, RESULT_TABLE_CLASS } from "@/lib/list-classes";
import { text } from "@/lib/messages";

export function GuildsTable({
  guilds,
  empty,
}: {
  guilds: ReadonlyArray<AdminGuild>;
  empty: ReactNode;
}) {
  if (guilds.length === 0) return empty;

  return (
    <>
      <GuildTiles guilds={guilds} />
      <div className={RESULT_TABLE_CLASS}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{text.columnGuild}</TableHead>
              <TableHead>{text.columnOwner}</TableHead>
              <TableHead>{text.columnStatus}</TableHead>
              <TableHead>{text.columnDiscord}</TableHead>
              <TableHead className="text-right">{text.columnMembers}</TableHead>
              <TableHead>{text.columnCreated}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {guilds.map((guild) => (
              <TableRow key={guild.id}>
                <TableCell>
                  <TextLink
                    render={
                      <Link
                        to="/organizations/$guildId"
                        params={{ guildId: guild.id }}
                      />
                    }
                    className={RESULT_NAME_LINK_CLASS}
                  >
                    <UserAvatar name={guild.name} image={guild.icon} />
                    <span className="grid min-w-0">
                      <span className="truncate">{guild.name}</span>
                      <span className="truncate text-xs font-normal text-muted-foreground">
                        {guild.vanityUrl ?? guild.id}
                      </span>
                    </span>
                  </TextLink>
                </TableCell>
                <TableCell>
                  {guild.owner.userId === null ? (
                    <span className="text-muted-foreground">
                      {guild.owner.name ?? text.unknownOwner}
                    </span>
                  ) : (
                    <TextLink
                      render={
                        <Link
                          to="/users/$userId"
                          params={{ userId: guild.owner.userId }}
                        />
                      }
                      className="text-sm"
                    >
                      {guild.owner.name ?? text.unknownOwner}
                    </TextLink>
                  )}
                </TableCell>
                <TableCell>
                  <GuildStatusBadge status={guild.status} />
                </TableCell>
                <TableCell>
                  <SyncStatusBadge
                    status={guild.syncStatus}
                    hasRequiredPermissions={guild.hasRequiredPermissions}
                  />
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {guild.activeMembers}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {formatDate(guild.createdAt)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
