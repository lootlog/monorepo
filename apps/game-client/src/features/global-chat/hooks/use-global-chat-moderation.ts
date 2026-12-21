import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "@/i18n/translation";
import { getApiErrorStatus } from "@lootlog/client/transport";
import { showRuntimeMessage } from "@/lib/margonem-runtime/adapters/legacy-ui-runtime-adapter";
import {
  getGetGlobalChatMutesQueryKey,
  useDeleteGlobalChatMessage,
  useMuteGlobalChatSender,
  usePinGlobalChatMessage,
  useUnmuteGlobalChatMessageSender,
  useUnmuteGlobalChatSender,
  useUnpinGlobalChatMessage,
} from "@lootlog/client/main";
import type { GLOBAL_CHAT_MUTE_DURATIONS_MINUTES } from "@lootlog/schema/chat";
import {
  getGlobalChatWorld,
  type GlobalChatChannel,
} from "@/store/global-chat.store";
import {
  removeGlobalChatMessage,
  setGlobalChatPinned,
  type GlobalChatPages,
} from "../global-chat.helpers";
import { getGlobalChatMessagesQueryKey } from "./use-global-chat";

export type GlobalChatMuteDuration =
  | (typeof GLOBAL_CHAT_MUTE_DURATIONS_MINUTES)[number]
  | null;

export const useGlobalChatModeration = (channel: GlobalChatChannel) => {
  const { t } = useTranslation("globalChat");
  const queryClient = useQueryClient();
  const world = getGlobalChatWorld(channel);
  const channelParams = world === undefined ? {} : { world };

  const update = (
    change: (data: GlobalChatPages | undefined) => GlobalChatPages | undefined,
  ) =>
    queryClient.setQueryData<GlobalChatPages>(
      getGlobalChatMessagesQueryKey(channel),
      change,
    );

  const onError = () => {
    showRuntimeMessage(t("errors.moderationFailed"));
  };

  const deleteMutation = useDeleteGlobalChatMessage({
    mutation: {
      onSuccess: (_, { pathParams }) =>
        update((data) => removeGlobalChatMessage(data, pathParams.messageId)),
      onError,
    },
  });

  const pinMutation = usePinGlobalChatMessage({
    mutation: {
      onSuccess: (pinned) =>
        update((data) => setGlobalChatPinned(data, pinned)),
      onError,
    },
  });

  const unpinMutation = useUnpinGlobalChatMessage({
    mutation: {
      onSuccess: () => update((data) => setGlobalChatPinned(data, null)),
      onError,
    },
  });

  const muteMutation = useMuteGlobalChatSender({
    mutation: {
      onSuccess: (mute) => {
        showRuntimeMessage(t("mute.muted", { name: mute.displayName }));
        void queryClient.invalidateQueries({
          queryKey: getGetGlobalChatMutesQueryKey(),
        });
      },
      onError,
    },
  });

  const unmuteMutation = useUnmuteGlobalChatMessageSender({
    mutation: {
      onSuccess: () => {
        showRuntimeMessage(t("mute.unmuted"));
        void queryClient.invalidateQueries({
          queryKey: getGetGlobalChatMutesQueryKey(),
        });
      },
      onError: (error) => {
        if (getApiErrorStatus(error) === 404)
          showRuntimeMessage(t("mute.notMuted"));
        else onError();
      },
    },
  });

  return {
    deleteMessage: (messageId: string) =>
      deleteMutation.mutate({
        pathParams: { messageId },
        params: channelParams,
      }),
    pinMessage: (messageId: string) =>
      pinMutation.mutate({ data: { ...channelParams, messageId } }),
    unpinMessage: () => unpinMutation.mutate({ params: channelParams }),
    muteSender: (messageId: string, durationMinutes: GlobalChatMuteDuration) =>
      muteMutation.mutate({
        data: { ...channelParams, messageId, durationMinutes },
      }),
    unmuteSender: (messageId: string) =>
      unmuteMutation.mutate({
        pathParams: { messageId },
        params: channelParams,
      }),
    isPending:
      unmuteMutation.isPending ||
      deleteMutation.isPending ||
      pinMutation.isPending ||
      unpinMutation.isPending ||
      muteMutation.isPending,
  };
};

export const useGlobalChatUnmute = () => {
  const { t } = useTranslation("globalChat");
  const queryClient = useQueryClient();

  return useUnmuteGlobalChatSender({
    mutation: {
      onSuccess: () =>
        void queryClient.invalidateQueries({
          queryKey: getGetGlobalChatMutesQueryKey(),
        }),
      onError: () => {
        showRuntimeMessage(t("errors.moderationFailed"));
      },
    },
  });
};
