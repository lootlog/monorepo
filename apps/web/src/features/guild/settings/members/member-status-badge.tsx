import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@lootlog/ui/components/tooltip";
import { getMemberDiscordSyncPresentation } from "./member-discord-sync.utils";
import { getMemberAccessState } from "./member-list-item.utils";
import { getMemberAccessSummary } from "./member-access-summary";
import type { GuildMember } from "@/features/guild/settings/members/members.types";
import { Badge, type BadgeProps } from "@lootlog/ui/components/badge";
import { Clock3, ShieldAlert, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";

type MemberStatusCopy = {
  label: string;
  variant: BadgeProps["variant"];
  className?: string;
  icon: LucideIcon;
};

export const MemberStatusBadge = ({ member }: { member: GuildMember }) => {
  const { t } = useTranslation();
  const state = getMemberAccessState({ member, isOnline: false });
  let copy: MemberStatusCopy = getMemberAccessSummary(state, t);

  if (state === "active" && member.roles.length === 0) {
    copy = {
      label: t("settings.members.statusNoRoles"),
      variant: "timer",
      icon: ShieldAlert,
    };
  } else if (state === "problem" && member.isStale) {
    copy = {
      label: t("settings.members.statusSyncStale"),
      variant: "timer",
      icon: Clock3,
    };
  }

  const Icon = copy.icon;

  const badge = (
    <Badge variant={copy.variant} size="sm" className={copy.className}>
      <Icon className="size-3" />
      {copy.label}
    </Badge>
  );

  const presentation = getMemberDiscordSyncPresentation(member);

  if (!presentation.showListIndicator) return badge;

  return (
    <Tooltip>
      <TooltipTrigger render={<span className="inline-flex">{badge}</span>} />
      <TooltipContent side="top" className="max-w-xs">
        <div className="space-y-1">
          <p className="text-sm font-semibold">
            {t(
              `settings.members.discordSync.status.${presentation.copyKey}.title`,
            )}
          </p>
          <p className="text-xs text-muted-foreground">
            {t(
              `settings.members.discordSync.status.${presentation.copyKey}.description`,
            )}
          </p>
          <p className="text-xs text-muted-foreground">
            {t("settings.members.discordSync.fields.technicalStatus")}:{" "}
            {member.lastDiscordStatus ??
              t("settings.members.discordSync.values.notAvailable")}
          </p>
        </div>
      </TooltipContent>
    </Tooltip>
  );
};
