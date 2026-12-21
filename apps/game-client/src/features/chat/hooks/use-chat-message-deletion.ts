import {
  type ChatMessageResponseDto,
  useDeleteChatMessage,
} from "@lootlog/client/main";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "@/i18n/translation";
import { showRuntimeMessage } from "@/lib/margonem-runtime/adapters/legacy-ui-runtime-adapter";
import { updateChatMessagesCache } from "../chat-query-cache.helpers";
import { removeChatMessage } from "../chat.helpers";

export const useChatMessageDeletion = () => {
  const { t } = useTranslation("chat");
  const queryClient = useQueryClient();

  const [deletingMessageIds, setDeletingMessageIds] = useState<
    ReadonlySet<string>
  >(() => new Set());

  const { mutate: deleteChatMessage } = useDeleteChatMessage({
    mutation: {
      onMutate: ({ pathParams }) => {
        setDeletingMessageIds(
          (current) => new Set([...current, pathParams.messageId]),
        );
      },
      onSuccess: (_response, { pathParams }) => {
        updateChatMessagesCache({
          guildId: pathParams.guildId,
          queryClient,
          updater: (old) =>
            old ? removeChatMessage(old, pathParams.messageId) : old,
        });
      },
      onError: () => {
        showRuntimeMessage(t("errors.deleteFailed"));
      },
      onSettled: (_response, _error, { pathParams }) => {
        setDeletingMessageIds((current) => {
          if (!current.has(pathParams.messageId)) return current;
          const next = new Set(current);
          next.delete(pathParams.messageId);

          return next;
        });
      },
    },
  });

  return {
    deletingMessageIds,
    deleteMessage: (message: ChatMessageResponseDto) => {
      deleteChatMessage({
        pathParams: { guildId: message.guildId, messageId: message.id },
      });
    },
  };
};
