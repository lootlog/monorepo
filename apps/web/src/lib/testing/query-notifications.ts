import { notifyManager } from "@tanstack/react-query";

export const deliverQueryNotifications = () =>
  new Promise<void>((resolve) => notifyManager.schedule(resolve));
