import type { AdminGuildDetails } from "@lootlog/schema/admin-guilds";
import { ChevronLink } from "@lootlog/ui/components/chevron-link";
import { PageHeader } from "@lootlog/ui/components/page-header";
import { StatsTile } from "@lootlog/ui/components/stats-tile";
import { StatsTileGrid } from "@lootlog/ui/components/stats-tile-grid";
import { StatsTileNumber } from "@lootlog/ui/components/stats-tile-number";
import { TextLink } from "@lootlog/ui/components/text-link";
import { Link } from "@tanstack/react-router";
import { FactList } from "@/components/fact-list";
import { GuildStatusBadge } from "@/components/guild-status-badge";
import { SyncStatusBadge } from "@/components/sync-status-badge";
import { UserAvatar } from "@/components/user-avatar";
import { formatDateTime } from "@/lib/format";
import { text } from "@/lib/messages";

export function GuildSummary({
  details,
  webUrl,
}: {
  details: AdminGuildDetails;
  webUrl: string;
}) {
  const { organization: guild, usage } = details;
  const limits = details.entitlement.effective;
  const ownerName = guild.owner.name ?? guild.owner.discordId;

  const tiles = [
    { label: text.usageMembers, value: guild.activeMembers },
    { label: text.usageInactiveMembers, value: usage.inactiveMembers },
    { label: text.usageDocuments(limits.documents), value: usage.documents },
    {
      label: text.usageNotificationRules(limits.notificationRules),
      value: usage.notificationRules,
    },
  ];

  return (
    <>
      <PageHeader
        media={
          <UserAvatar name={guild.name} image={guild.icon} className="size-9" />
        }
        title={guild.name}
        status={
          <>
            <GuildStatusBadge status={guild.status} />
            <SyncStatusBadge
              status={guild.syncStatus}
              hasRequiredPermissions={guild.hasRequiredPermissions}
            />
          </>
        }
        actions={
          guild.status === "active" ? (
            <ChevronLink
              href={new URL(
                `/${guild.vanityUrl ?? guild.id}`,
                webUrl,
              ).toString()}
              target="_blank"
              rel="noreferrer"
            >
              {text.openInLootlog}
            </ChevronLink>
          ) : null
        }
      >
        <FactList
          facts={[
            { label: text.guildId, value: guild.id },
            {
              label: text.vanityUrl,
              value: guild.vanityUrl ?? text.noVanityUrl,
            },
            {
              label: text.created,
              value: formatDateTime(guild.createdAt),
            },
            {
              label: text.owner,
              value:
                guild.owner.userId === null ? (
                  ownerName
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
                    {ownerName}
                  </TextLink>
                ),
            },
          ]}
        />
      </PageHeader>
      <StatsTileGrid framed className="sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((tile) => (
          <StatsTile
            key={tile.label}
            label={tile.label}
            value={<StatsTileNumber value={tile.value} />}
          />
        ))}
      </StatsTileGrid>
    </>
  );
}
