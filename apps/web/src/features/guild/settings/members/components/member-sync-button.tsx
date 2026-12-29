import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@lootlog/ui/components/tooltip";
import { Button } from "@lootlog/ui/components/button";
import { SuccessCheckIcon } from "@lootlog/ui/components/success-check-icon";
import { RefreshCw } from "lucide-react";
import { useContext, type FC } from "react";
import {
  type MemberResponseDto as GuildMember,
  getFetchLootsByGuildIdQueryKey,
  getGetGuildMembersQueryKey,
  useRefreshMember,
} from "@lootlog/client/main";
import { getApiErrorStringField } from "@lootlog/client/transport";
import {
  getPermissionRefreshWarning,
  usePermissionRefreshInfo,
} from "@/hooks/utils/use-permission-refresh-info";
import { useSuccessFlash } from "@/hooks/utils/use-success-flash";
import { useGuildId } from "@/hooks/context/use-guild-id";
import { useQueryClient } from "@tanstack/react-query";
import { RefreshStatusContext } from "@/features/guild/settings/members/contexts/refresh-status-context";
import { replaceCachedGuildMember } from "@/features/guild/settings/members/member-query-cache";
import { toast } from "@lootlog/ui/lib/toast";

import { useTranslation } from "react-i18next";
import { cn } from "cn";

export type MemberSyncButtonProps = {
  member: GuildMember;
  className?: string;
  size?: "sm" | "lg";
  variant?: "ghost" | "chip";
  onMemberMissing?: () => void;
};

export const MemberSyncButton: FC<MemberSyncButtonProps> = ({
  member,
  className,
  size,
  variant,
  onMemberMissing,
}) => {
  const { t } = useTranslation();
  const guildId = useGuildId();
  const queryClient = useQueryClient();
  const refreshStatusContext = useContext(RefreshStatusContext);
  const refreshed = useSuccessFlash();

  const { mutate: refreshMember, isPending } = useRefreshMember({
    mutation: {
      onSuccess: (data, variables) => {
        const currentGuildId = String(variables.pathParams.guildId);
        const memberId = String(variables.pathParams.discordId);

        if (data) {
          replaceCachedGuildMember(queryClient, currentGuildId, data);
        }

        const warning = getPermissionRefreshWarning(data);

        if (warning) {
          refreshStatusContext?.clearRefreshedId(memberId);
          toast.warning(t(warning));
        } else if (data?.active) {
          refreshStatusContext?.markAsRefreshed([memberId]);
          refreshed.flash();
          toast.success(t("settings.members.refreshSuccess"));
        } else if (data) {
          toast.warning(t("settings.members.refreshAccessDisabled"));
        } else {
          onMemberMissing?.();
          toast.warning(t("settings.members.refreshNotFound"));
        }

        void Promise.all([
          queryClient.invalidateQueries({
            queryKey: getGetGuildMembersQueryKey({
              guildId: currentGuildId,
            }),
          }),
          queryClient.invalidateQueries({
            queryKey: getFetchLootsByGuildIdQueryKey({
              guildId: currentGuildId,
            }),
          }),
        ]);
      },
      onError: (error, variables) => {
        const memberId = variables?.pathParams.discordId;

        if (memberId && refreshStatusContext) {
          refreshStatusContext.markAsFailed([memberId]);
        }

        toast.error(
          getApiErrorStringField(error, "code") === "MEMBER_TTL_ACTIVE"
            ? t("settings.members.refreshRateLimit")
            : t("settings.members.refreshError"),
        );
      },
    },
  });

  const canRefresh = Boolean(member.globalUserId);
  const refreshReferenceAt = member.lastDiscordSyncAt;
  const permissionRefreshInfo = usePermissionRefreshInfo(refreshReferenceAt);

  const canTriggerRefresh = refreshReferenceAt
    ? permissionRefreshInfo.canTriggerRefresh
    : true;

  let canTriggerRefreshText = t("settings.members.refreshNoDiscordSync");

  if (refreshReferenceAt && canTriggerRefresh) {
    canTriggerRefreshText = t(
      "settings.members.refreshMemberPermissionsTooltip",
    );
  } else if (refreshReferenceAt) {
    canTriggerRefreshText = permissionRefreshInfo.canTriggerRefreshText;
  }

  let tooltipText = canTriggerRefreshText;

  if (!canRefresh) {
    tooltipText = t("settings.members.refreshUnavailable");
  } else if (member.refreshQueued) {
    tooltipText = t("settings.members.refreshQueued");
  }

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span data-action-wrapper>
            <Button
              className={cn("justify-center", className)}
              size={size}
              variant={variant}
              loading={isPending}
              icon={
                refreshed.shown ? (
                  <SuccessCheckIcon />
                ) : (
                  <RefreshCw className="size-4" />
                )
              }
              disabled={
                isPending ||
                !canRefresh ||
                member.refreshQueued ||
                !canTriggerRefresh
              }
              onClick={(e) => {
                e.stopPropagation();

                if (!guildId) {
                  return;
                }

                refreshMember({
                  pathParams: {
                    guildId,
                    discordId: member.userId,
                  },
                });
              }}
            >
              {t("settings.members.refreshPermissions")}
            </Button>
          </span>
        }
      />
      <TooltipContent>{tooltipText}</TooltipContent>
    </Tooltip>
  );
};
