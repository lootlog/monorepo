import { create } from "zustand";

type ToolNotificationEvent =
  | {
      readonly kind: "fight";
      readonly status: "done";
      readonly winRate: number;
      readonly runs: number;
    }
  | { readonly kind: "fight"; readonly status: "failed" }
  | {
      readonly kind: "buildFinder";
      readonly status: "done" | "failed";
      readonly runId: string;
    };

export type ToolNotification = ToolNotificationEvent & {
  readonly id: string;
  readonly createdAt: number;
  readonly isRead: boolean;
};

type ToolNotificationsState = {
  readonly notifications: readonly ToolNotification[];
};

const MAX_NOTIFICATIONS = 20;

export const useToolNotifications = create<ToolNotificationsState>()(() => ({
  notifications: [],
}));

export const notifyTool = (
  event: ToolNotificationEvent,
  { isSeen }: { readonly isSeen: boolean },
) =>
  useToolNotifications.setState(({ notifications }) => ({
    notifications: [
      {
        ...event,
        id: crypto.randomUUID(),
        createdAt: Date.now(),
        isRead: isSeen,
      },
      ...notifications,
    ].slice(0, MAX_NOTIFICATIONS),
  }));

export const markToolNotificationsRead = () =>
  useToolNotifications.setState(({ notifications }) => ({
    notifications: notifications.map((notification) =>
      notification.isRead ? notification : { ...notification, isRead: true },
    ),
  }));

export const clearToolNotifications = () =>
  useToolNotifications.setState({ notifications: [] });

export const isShowing = (pathname: string) =>
  typeof window !== "undefined" && window.location.pathname === pathname;
