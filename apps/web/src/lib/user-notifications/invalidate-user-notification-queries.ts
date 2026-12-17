import type { QueryClient } from "@tanstack/react-query";
import {
  invalidateGetUserTargets,
  invalidateGetWatchedItems,
} from "@lootlog/client/main";

export const invalidateUserNotificationQueries = (queryClient: QueryClient) =>
  Promise.all([
    invalidateGetUserTargets(queryClient),
    invalidateGetWatchedItems(queryClient),
  ]);
