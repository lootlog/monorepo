import { useMutation } from "@tanstack/react-query";
import { sendChatMessage, type SendChatMessageOptions } from "@/api/chat.api";
import { getSendChatMessageMutationOptions } from "@lootlog/client/main";

export const useSendChatMessage = () => {
  const { mutationKey } = getSendChatMessageMutationOptions();

  // oxlint-disable-next-line react-doctor/query-mutation-missing-invalidation -- useChatMessages applies authoritative CHAT_MESSAGE socket events to the shared query cache.
  return useMutation({
    mutationKey,
    mutationFn: (options: SendChatMessageOptions) => sendChatMessage(options),
  });
};
