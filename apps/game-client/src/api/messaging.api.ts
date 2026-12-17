import {
  sendNotification,
  type CreateNotificationDto,
  type NotificationResponseDto,
} from "@lootlog/client/main";

import { runSingleLoggedAction } from "@/lib/logs/log-actions";
import { requireLocation } from "./require-location";

export type CreateNotificationOptions = CreateNotificationDto;

export type CreateNotificationResponse = NotificationResponseDto;

export function createNotification(
  options: CreateNotificationOptions,
): Promise<CreateNotificationResponse> {
  return runSingleLoggedAction({
    actionType: "create_notification",
    actionPayload: options,
    request: {
      method: "POST",
      endpoint: "/messaging",
      payload: options,
    },
    execute: () => {
      if (options.npc) requireLocation(options.npc.location);

      return sendNotification(options);
    },
  });
}
