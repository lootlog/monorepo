import { useGuildId } from "@/hooks/context/use-guild-id";
import { useCancelGuildJob } from "@lootlog/client/main";
import { getNotificationErrorMessage } from "@/lib/notifications/get-notification-error-message";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "@lootlog/ui/lib/toast";
import {
  getGuildNotificationMutationCallbacks,
  prepareGuildNotificationMutation,
  removeGuildNotificationJobFromCache,
  type GuildNotificationCacheSnapshot,
} from "../notifications-api";

export const useCancelNotificationJob = () => {
  const { t } = useTranslation();
  const guildId = useGuildId();
  const queryClient = useQueryClient();

  const cancelGuildJob = useCancelGuildJob<
    unknown,
    GuildNotificationCacheSnapshot | undefined
  >({
    mutation: {
      onMutate: async (variables) => {
        if (!guildId) {
          return undefined;
        }

        const previousNotifications = await prepareGuildNotificationMutation(
          queryClient,
          guildId,
        );

        removeGuildNotificationJobFromCache(
          queryClient,
          guildId,
          variables.pathParams.jobId,
        );

        return previousNotifications;
      },
      ...getGuildNotificationMutationCallbacks(queryClient, guildId),
    },
  });

  const cancelJob = async (jobId: string) => {
    if (!guildId) {
      toast.error(t("settings.notifications.toasts.jobCancelError"));
      throw new Error("Missing guild id.");
    }

    try {
      await cancelGuildJob.mutateAsync({
        pathParams: { guildId, jobId },
      });
      toast.success(t("settings.notifications.toasts.jobCanceled"));
    } catch (error) {
      toast.error(
        getNotificationErrorMessage(
          error,
          t,
          t("settings.notifications.toasts.jobCancelError"),
        ),
      );
      throw error;
    }
  };

  return { cancelJob, isCanceling: cancelGuildJob.isPending };
};
