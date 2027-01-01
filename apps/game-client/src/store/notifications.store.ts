import type { NotificationSent } from "@lootlog/protocol/realtime/organization-events";
import type { PartyGatheringCharacterBase } from "@/types/party-gathering";
import { getHeroTrackerGroupKeySuffix } from "@/utils/notifications-and-detector/hero-tracker-notification";
import { getTimerNpcId } from "@lootlog/domain/npc-identity";
import { CHAT_MESSAGE_LIMIT } from "@lootlog/schema/chat";
import { create } from "zustand";

export type NotificationWithServers = NotificationSent & {
  servers: string[];
};

export type MentionNotification = {
  type: "chat-mention";
  sourceNpc?: { type: string; lvl: number } | null;
  notificationId: string;
  discordId: string;
  guildId: string;
  world: string;
  createdAt: string;
  message: string;
  servers: string[];
};

export type PartyGatheringNotification = {
  notificationId: string;
  guildId: string;
  discordId: string;
  world: string;
  createdAt: string;
  character: PartyGatheringCharacterBase;
  description?: string;
  minLvl?: number;
  maxLvl?: number;
  servers: string[];
  type: "party-gathering";
};

export type StoredNotification = (
  | NotificationWithServers
  | MentionNotification
  | PartyGatheringNotification
) & {
  listKey: string;
  receivedAtMs: number;
  recentReportIds: string[];
  reportCountByGuildId: Record<string, number>;
  killedAtMs?: number;
};

export type NotificationNpcKill = {
  guildId: string;
  world: string;
  npcId: number;
  killedAtMs: number;
};

export type NotificationAutoHideState = {
  deadlineMs: number | null;
  pausedRemainingMs: number | null;
  durationMs: number;
};

export type NotificationAutoHideCountdown = {
  deadlineMs: number;
  durationMs: number;
};

type PresentableNotification =
  | NotificationWithServers
  | MentionNotification
  | PartyGatheringNotification;

export type NotificationPresentation = {
  notification: PresentableNotification;
  autoHideDurationMs?: number;
};

const MAX_NOTIFICATIONS = 50;

const MAX_RECENT_REPORT_IDS = 32;

interface NotificationsState {
  recentNpcKills: ReadonlyMap<string, number>;
  notifications: StoredNotification[];
  notificationAutoHideByListKey: Record<string, NotificationAutoHideState>;
  latestNotificationAnimationCycle: number;
  latestPresentationStartedEmpty: boolean;
  presentNotifications: (
    presentations: readonly NotificationPresentation[],
  ) => ReadonlySet<NotificationPresentation>;
  clearNotifications: () => void;
  removeNotifications: (ids: readonly string[]) => void;
  removeNotification: (id: string) => void;
  removeNotificationsByNpcIds: (
    npcIds: readonly number[],
    world?: string,
  ) => void;
  markNpcKilled: (kill: NotificationNpcKill) => void;
  pauseNotificationAutoHide: (
    listKey: string,
    derivedCountdown?: NotificationAutoHideCountdown,
  ) => void;
  resumeNotificationAutoHide: (listKey: string) => void;
}

const isPartyGatheringNotification = (
  notification: PresentableNotification | StoredNotification,
) => "type" in notification && notification.type === "party-gathering";

const getMergedServers = (
  currentNotification: StoredNotification,
  nextNotification: PresentableNotification,
) => [
  ...new Set([...currentNotification.servers, ...nextNotification.servers]),
];

export const getNpcWorldKey = (npcId: number | string, world: string) =>
  `${npcId}:${world}`;

export const getNpcKillKey = (guildId: string, world: string, npcId: number) =>
  `${guildId}:${getNpcWorldKey(npcId, world)}`;

const getNpcGroupKey = (
  notification: PresentableNotification | StoredNotification,
) => {
  if (
    !("npc" in notification) ||
    !notification.npc ||
    notification.message ||
    notification.isGatheringParty
  ) {
    return undefined;
  }

  return `${getNpcWorldKey(notification.npc.id, notification.world)}${getHeroTrackerGroupKeySuffix(notification)}`;
};

const getSupersededHeroTrackerNotifications = (
  notifications: readonly StoredNotification[],
): ReadonlySet<StoredNotification> => {
  const openTrackerKeys = new Set<string>();
  const unclaimedTrackers: Array<[string, StoredNotification]> = [];

  for (const notification of notifications) {
    if (!("heroTracker" in notification) || !notification.npc) continue;

    const key = getNpcWorldKey(notification.npc.id, notification.world);

    if (notification.heroTracker?.state === "open") openTrackerKeys.add(key);
    else if (notification.heroTracker?.state === "unclaimed")
      unclaimedTrackers.push([key, notification]);
  }

  return new Set(
    unclaimedTrackers.flatMap(([key, notification]) =>
      openTrackerKeys.has(key) ? [notification] : [],
    ),
  );
};

const isKilledBy = (
  notification: StoredNotification,
  kill: NotificationNpcKill,
) =>
  notification.killedAtMs === undefined &&
  "npc" in notification &&
  notification.npc !== undefined &&
  notification.world === kill.world &&
  notification.servers.includes(kill.guildId) &&
  getTimerNpcId(notification.npc) === kill.npcId &&
  Date.parse(notification.createdAt) <= kill.killedAtMs;

const upsertNotificationBatch = (
  currentNotifications: readonly StoredNotification[],
  presentations: readonly NotificationPresentation[],
  onStoredNotification: (
    presentation: NotificationPresentation,
    storedNotification: StoredNotification,
    receivedAtMs: number,
  ) => void,
) => {
  const rows = [...currentNotifications].reverse();
  const rowIndexByReportId = new Map<string, number>();
  const rowIndexByNpcGroupKey = new Map<string, number>();
  const addedPresentations = new Set<NotificationPresentation>();

  const indexRow = (row: StoredNotification, rowIndex: number) => {
    for (const reportId of row.recentReportIds) {
      rowIndexByReportId.set(reportId, rowIndex);
    }

    const npcGroupKey = getNpcGroupKey(row);

    if (npcGroupKey !== undefined) {
      rowIndexByNpcGroupKey.set(npcGroupKey, rowIndex);
    }
  };

  rows.forEach(indexRow);

  for (const presentation of presentations) {
    const { notification } = presentation;
    const receivedAtMs = Date.now();
    const reportRowIndex = rowIndexByReportId.get(notification.notificationId);
    const npcGroupKey = getNpcGroupKey(notification);

    const rowIndex =
      reportRowIndex ??
      (npcGroupKey === undefined
        ? undefined
        : rowIndexByNpcGroupKey.get(npcGroupKey));

    const existingNotification =
      rowIndex === undefined ? undefined : rows[rowIndex];

    if (rowIndex === undefined || !existingNotification) {
      const storedNotification: StoredNotification = {
        ...notification,
        listKey: notification.notificationId,
        receivedAtMs,
        recentReportIds: [notification.notificationId],
        reportCountByGuildId: { [notification.guildId]: 1 },
      };

      rows.push(storedNotification);
      indexRow(storedNotification, rows.length - 1);
      addedPresentations.add(presentation);
      onStoredNotification(presentation, storedNotification, receivedAtMs);
      continue;
    }

    const isNewReport = reportRowIndex === undefined;

    const { killedAtMs, ...existingRow } = existingNotification;

    const isReportedAliveAfterKill =
      isNewReport &&
      killedAtMs !== undefined &&
      Date.parse(notification.createdAt) > killedAtMs;

    const storedNotification: StoredNotification = {
      ...(existingRow.notificationId === notification.notificationId
        ? { ...existingRow, ...notification }
        : existingRow),
      listKey: existingNotification.listKey,
      receivedAtMs,
      recentReportIds: isNewReport
        ? [
            ...existingNotification.recentReportIds,
            notification.notificationId,
          ].slice(-MAX_RECENT_REPORT_IDS)
        : existingNotification.recentReportIds,
      reportCountByGuildId: isNewReport
        ? {
            ...existingNotification.reportCountByGuildId,
            [notification.guildId]:
              (existingNotification.reportCountByGuildId[
                notification.guildId
              ] ?? 0) + 1,
          }
        : existingNotification.reportCountByGuildId,
      servers: getMergedServers(existingNotification, notification),
    };

    if (killedAtMs !== undefined && !isReportedAliveAfterKill) {
      storedNotification.killedAtMs = killedAtMs;
    }

    rows[rowIndex] = storedNotification;
    indexRow(storedNotification, rowIndex);
    onStoredNotification(presentation, storedNotification, receivedAtMs);
  }

  return {
    addedPresentations,
    notifications: rows.reverse(),
  };
};

export const useNotificationsStore = create<NotificationsState>()(
  (set, get) => ({
    recentNpcKills: new Map(),
    notifications: [],
    notificationAutoHideByListKey: {},
    latestNotificationAnimationCycle: 0,
    latestPresentationStartedEmpty: false,
    presentNotifications: (presentations) => {
      let addedPresentations: ReadonlySet<NotificationPresentation> = new Set();

      set((state) => {
        if (presentations.length === 0) {
          return state;
        }

        let notificationAutoHideByListKey = state.notificationAutoHideByListKey;
        let hasAutoHideChanges = false;

        const getWritableAutoHideState = () => {
          if (!hasAutoHideChanges) {
            notificationAutoHideByListKey = {
              ...notificationAutoHideByListKey,
            };
            hasAutoHideChanges = true;
          }

          return notificationAutoHideByListKey;
        };

        const batch = upsertNotificationBatch(
          state.notifications,
          presentations,
          ({ autoHideDurationMs }, storedNotification, receivedAtMs) => {
            if (autoHideDurationMs === undefined) {
              return;
            }

            const writableAutoHideState = getWritableAutoHideState();
            const { listKey } = storedNotification;

            if (autoHideDurationMs <= 0) {
              delete writableAutoHideState[listKey];

              return;
            }

            const isPaused =
              (writableAutoHideState[listKey]?.pausedRemainingMs ?? null) !==
              null;

            writableAutoHideState[listKey] = isPaused
              ? {
                  deadlineMs: null,
                  pausedRemainingMs: autoHideDurationMs,
                  durationMs: autoHideDurationMs,
                }
              : {
                  deadlineMs: receivedAtMs + autoHideDurationMs,
                  pausedRemainingMs: null,
                  durationMs: autoHideDurationMs,
                };
          },
        );

        addedPresentations = batch.addedPresentations;
        let { notifications } = batch;

        const supersededNotifications =
          getSupersededHeroTrackerNotifications(notifications);

        if (supersededNotifications.size > 0) {
          notifications = notifications.filter(
            (notification) => !supersededNotifications.has(notification),
          );
        }

        const evictedNotifications = [
          ...supersededNotifications,
          ...notifications.slice(MAX_NOTIFICATIONS),
        ];

        notifications = notifications.slice(0, MAX_NOTIFICATIONS);

        if (evictedNotifications.length > 0) {
          const writableAutoHideState = getWritableAutoHideState();
          evictedNotifications.forEach((notification) => {
            delete writableAutoHideState[notification.listKey];
          });
        }

        if (addedPresentations.size === 0) {
          return { notifications, notificationAutoHideByListKey };
        }

        return {
          notifications,
          notificationAutoHideByListKey,
          latestNotificationAnimationCycle:
            state.latestNotificationAnimationCycle + 1,
          latestPresentationStartedEmpty: state.notifications.length === 0,
        };
      });

      return addedPresentations;
    },
    clearNotifications: () =>
      set((state) => {
        if (
          state.notifications.length === 0 &&
          Object.keys(state.notificationAutoHideByListKey).length === 0
        ) {
          return state;
        }

        return {
          notifications: [],
          notificationAutoHideByListKey: {},
        };
      }),
    removeNotifications: (ids) =>
      set((state) => {
        if (ids.length === 0) {
          return state;
        }

        const idSet = new Set(ids);

        const notificationsToRemove = state.notifications.filter(
          (notification) => idSet.has(notification.notificationId),
        );

        if (notificationsToRemove.length === 0) {
          return state;
        }

        const notificationAutoHideByListKey = {
          ...state.notificationAutoHideByListKey,
        };

        notificationsToRemove.forEach((notification) => {
          delete notificationAutoHideByListKey[notification.listKey];
        });

        return {
          notifications: state.notifications.filter(
            (notification) => !idSet.has(notification.notificationId),
          ),
          notificationAutoHideByListKey,
        };
      }),
    removeNotification: (id) => get().removeNotifications([id]),
    removeNotificationsByNpcIds: (npcIds, world) =>
      set((state) => {
        if (npcIds.length === 0) {
          return state;
        }

        const npcIdSet = new Set(npcIds);
        let notificationAutoHideByListKey = state.notificationAutoHideByListKey;
        let removedAnyNotification = false;

        const notifications = state.notifications.filter((notification) => {
          if (isPartyGatheringNotification(notification)) {
            return true;
          }

          const npc = "npc" in notification ? notification.npc : undefined;

          const shouldRemove =
            npc?.id !== undefined &&
            npcIdSet.has(npc.id) &&
            (world ? notification.world === world : true);

          if (shouldRemove) {
            if (!removedAnyNotification) {
              notificationAutoHideByListKey = {
                ...state.notificationAutoHideByListKey,
              };
            }

            removedAnyNotification = true;
            delete notificationAutoHideByListKey[notification.listKey];

            return false;
          }

          return true;
        });

        if (!removedAnyNotification) {
          return state;
        }

        return {
          notifications,
          notificationAutoHideByListKey,
        };
      }),
    markNpcKilled: (kill) =>
      set((state) => {
        const key = getNpcKillKey(kill.guildId, kill.world, kill.npcId);
        let markedAnyNotification = false;

        const notifications = state.notifications.map((notification) => {
          if (!isKilledBy(notification, kill)) return notification;

          markedAnyNotification = true;

          return { ...notification, killedAtMs: kill.killedAtMs };
        });

        const previous = state.recentNpcKills.get(key);

        if (previous !== undefined && previous >= kill.killedAtMs)
          return markedAnyNotification ? { notifications } : state;

        const recentNpcKills = new Map(state.recentNpcKills);
        recentNpcKills.delete(key);
        recentNpcKills.set(key, kill.killedAtMs);

        if (recentNpcKills.size > CHAT_MESSAGE_LIMIT) {
          const oldest = recentNpcKills.keys().next().value;

          if (oldest !== undefined) recentNpcKills.delete(oldest);
        }

        return {
          recentNpcKills,
          notifications: markedAnyNotification
            ? notifications
            : state.notifications,
        };
      }),
    pauseNotificationAutoHide: (listKey, derivedCountdown) =>
      set((state) => {
        const currentState =
          state.notificationAutoHideByListKey[listKey] ??
          (derivedCountdown && {
            ...derivedCountdown,
            pausedRemainingMs: null,
          });

        if (!currentState || currentState.deadlineMs === null) {
          return state;
        }

        return {
          notificationAutoHideByListKey: {
            ...state.notificationAutoHideByListKey,
            [listKey]: {
              ...currentState,
              deadlineMs: null,
              pausedRemainingMs: Math.max(
                0,
                currentState.deadlineMs - Date.now(),
              ),
            },
          },
        };
      }),
    resumeNotificationAutoHide: (listKey) =>
      set((state) => {
        const currentState = state.notificationAutoHideByListKey[listKey];

        if (!currentState || currentState.pausedRemainingMs === null) {
          return state;
        }

        return {
          notificationAutoHideByListKey: {
            ...state.notificationAutoHideByListKey,
            [listKey]: {
              ...currentState,
              deadlineMs: Date.now() + currentState.pausedRemainingMs,
              pausedRemainingMs: null,
            },
          },
        };
      }),
  }),
);

export const isMentionNotification = (
  notification: StoredNotification,
): notification is StoredNotification & MentionNotification =>
  "type" in notification && notification.type === "chat-mention";

export const getNotificationReportCount = (notification: StoredNotification) =>
  Math.max(
    1,
    Object.values(notification.reportCountByGuildId).reduce(
      (sum, count) => sum + count,
      0,
    ),
  );
