import { useGuildId } from "@/hooks/context/use-guild-id";
import {
  useDeleteGuildTarget,
  type NotificationTargetResponseDto,
} from "@lootlog/client/main";
import { getNotificationErrorMessage } from "@/lib/notifications/get-notification-error-message";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "@lootlog/ui/lib/toast";
import {
  getOptimisticGuildNotificationRemovalCallbacks,
  removeGuildNotificationTargetFromCache,
  type GuildNotificationCacheSnapshot,
} from "../notifications-api";

export const useDeleteNotificationTarget = (
  target: NotificationTargetResponseDto,
) => {
  const { t } = useTranslation();
  const guildId = useGuildId();
  const queryClient = useQueryClient();

  const deleteTarget = useDeleteGuildTarget<
    unknown,
    GuildNotificationCacheSnapshot | undefined
  >({
    mutation: getOptimisticGuildNotificationRemovalCallbacks(
      queryClient,
      guildId,
      (organizationId, { targetId }: { targetId: number }) =>
        removeGuildNotificationTargetFromCache(
          queryClient,
          organizationId,
          targetId,
        ),
    ),
  });

  const handleDelete = async () => {
    if (!guildId) {
      toast.error(t("settings.notifications.toasts.targetDeleteError"));
      throw new Error("Missing guild id.");
    }

    try {
      await deleteTarget.mutateAsync({
        pathParams: { guildId, targetId: target.id },
      });
      toast.success(t("settings.notifications.toasts.targetDeleted"));
    } catch (error) {
      toast.error(
        getNotificationErrorMessage(
          error,
          t,
          t("settings.notifications.toasts.targetDeleteError"),
        ),
      );
      throw error;
    }
  };

  return { handleDelete, isDeleting: deleteTarget.isPending };
};
