import { getFixedT } from "@/i18n/translation";
import { showRuntimeMessage } from "@/lib/margonem-runtime/adapters/legacy-ui-runtime-adapter";
import {
  NotificationChatPublishError,
  isNotificationRateLimitError,
} from "./use-notification-chat-orchestration";

const t = getFixedT("chat");

export const useChatSendError = () => {
  return (cause: unknown) => {
    if (cause instanceof NotificationChatPublishError) {
      showRuntimeMessage(t("quickActions.partialDelivery"));
    } else {
      showRuntimeMessage(
        t(
          isNotificationRateLimitError(cause)
            ? "errors.rateLimited"
            : "errors.sendFailed",
        ),
      );
    }
  };
};
