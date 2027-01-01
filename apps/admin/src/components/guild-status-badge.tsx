import type { AdminGuildStatus } from "@lootlog/schema/admin-guilds";
import { Badge } from "@lootlog/ui/components/badge";
import { guildStatusText } from "@/lib/messages";

const variant = {
  active: "ready",
  suspended: "destructive",
  inactive: "secondary",
} as const;

export function GuildStatusBadge({ status }: { status: AdminGuildStatus }) {
  return <Badge variant={variant[status]}>{guildStatusText[status]}</Badge>;
}
