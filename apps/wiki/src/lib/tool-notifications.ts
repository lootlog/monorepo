import { Option, Schema } from "effect";
import { useSyncExternalStore } from "react";
import { create } from "zustand";
import {
  createJSONStorage,
  persist,
  type StateStorage,
} from "zustand/middleware";

const NotificationMeta = {
  id: Schema.String,
  createdAt: Schema.Number,
  isRead: Schema.Boolean,
};

const ToolNotification = Schema.Union([
  Schema.Struct({
    ...NotificationMeta,
    kind: Schema.Literal("fight"),
    status: Schema.Literal("done"),
    winRate: Schema.Number,
    runs: Schema.Number,
  }),
  Schema.Struct({
    ...NotificationMeta,
    kind: Schema.Literal("fight"),
    status: Schema.Literal("failed"),
  }),
  Schema.Struct({
    ...NotificationMeta,
    kind: Schema.Literal("buildFinder"),
    status: Schema.Literals(["done", "failed"]),
    runId: Schema.String,
  }),
]);

export type ToolNotification = typeof ToolNotification.Type;

type WithoutMeta<Notification> = Notification extends unknown
  ? Omit<Notification, keyof typeof NotificationMeta>
  : never;

type ToolNotificationEvent = WithoutMeta<ToolNotification>;

type ToolNotificationsState = {
  readonly notifications: readonly ToolNotification[];
};

const STORAGE_KEY = "lootlog-wiki-tool-notifications";

const MAX_NOTIFICATIONS = 20;

const NO_STORAGE: StateStorage = {
  getItem: () => null,
  setItem: () => undefined,
  removeItem: () => undefined,
};

const decodeStored = Schema.decodeUnknownOption(
  Schema.Struct({ notifications: Schema.Array(Schema.Unknown) }),
);

const isToolNotification = Schema.is(ToolNotification);

const useToolNotifications = create<ToolNotificationsState>()(
  persist((): ToolNotificationsState => ({ notifications: [] }), {
    name: STORAGE_KEY,
    storage: createJSONStorage(() =>
      typeof localStorage === "undefined" ? NO_STORAGE : localStorage,
    ),
    version: 1,
    merge: (persisted, current) =>
      Option.match(decodeStored(persisted), {
        onNone: () => current,
        onSome: ({ notifications }) => ({
          ...current,
          notifications: notifications
            .filter(isToolNotification)
            .slice(0, MAX_NOTIFICATIONS),
        }),
      }),
  }),
);

const NO_NOTIFICATIONS: readonly ToolNotification[] = [];

export const useRestoredToolNotifications = () => {
  const isRestored = useSyncExternalStore(
    useToolNotifications.persist.onFinishHydration,
    useToolNotifications.persist.hasHydrated,
    () => false,
  );

  const notifications = useToolNotifications((state) => state.notifications);

  return isRestored ? notifications : NO_NOTIFICATIONS;
};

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
