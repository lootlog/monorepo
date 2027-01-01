import type { GuildAuditEntry } from "@lootlog/schema/admin-guilds";
import { TextLink } from "@lootlog/ui/components/text-link";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { AuditEntries } from "@/components/audit-entries";
import { formatAuditDetails } from "@/lib/audit-details";
import { formatDateTime } from "@/lib/format";
import { guildAuditActionText, text } from "@/lib/messages";

export function GuildAuditTable({
  entries,
  showGuild,
  empty,
}: {
  entries: ReadonlyArray<GuildAuditEntry>;
  showGuild: boolean;
  empty: ReactNode;
}) {
  if (entries.length === 0) return empty;

  return (
    <AuditEntries
      targetLabel={showGuild ? text.auditGuild : undefined}
      entries={entries.map((entry) => ({
        id: entry.id,
        when: formatDateTime(entry.createdAt),
        action: guildAuditActionText[entry.action],
        target: (
          <TextLink
            render={
              <Link
                to="/organizations/$guildId"
                params={{ guildId: entry.organizationId }}
              />
            }
            className="text-sm"
          >
            {entry.organizationName}
          </TextLink>
        ),
        actor: entry.actor,
        details: formatAuditDetails(entry.details),
      }))}
    />
  );
}
