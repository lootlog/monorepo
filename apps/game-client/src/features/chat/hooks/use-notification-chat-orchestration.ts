import { useSendNotification } from "@lootlog/client/main";
import { isApiError } from "@lootlog/client/transport";
import { useState } from "react";

type StartNotificationMessageOptions<TResult> = {
  guildIds: string[];
  world: string;
  message: string;
  sendChatMessage: (guildIds: string[]) => Promise<TResult>;
};

export class NotificationChatPublishError extends Error {
  constructor(cause: unknown) {
    super("Notification delivered, chat publishing failed", { cause });
    this.name = "NotificationChatPublishError";
  }
}

export const useNotificationChatOrchestration = () => {
  const { mutateAsync: createNotificationAsync } = useSendNotification();

  const [isCreatingNotificationMessage, setIsCreatingNotificationMessage] =
    useState(false);

  const publishNotificationMessage = async <TResult>({
    guildIds,
    world,
    message,
    sendChatMessage,
  }: StartNotificationMessageOptions<TResult>) => {
    const response = await createNotificationAsync({
      data: {
        guildIds,
        message,
        world,
      },
    });

    const result = await sendChatMessage(response.guildIds).catch(
      (cause: unknown) => {
        throw new NotificationChatPublishError(cause);
      },
    );

    return { result };
  };

  const startNotificationMessage = <TResult>(
    options: StartNotificationMessageOptions<TResult>,
  ) => {
    setIsCreatingNotificationMessage(true);

    return publishNotificationMessage(options).finally(() => {
      setIsCreatingNotificationMessage(false);
    });
  };

  return {
    isCreatingNotificationMessage,
    startNotificationMessage,
  };
};

export const isNotificationRateLimitError = (cause: unknown): boolean =>
  isApiError(cause) && cause.status === 429;
