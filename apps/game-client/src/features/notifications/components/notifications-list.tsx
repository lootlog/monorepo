import { MOTION_DURATION_MS, MOTION_EASING } from "@/lib/motion";
import { useAnimationEffects } from "@/hooks/use-animation-effects";
import { useLootlogGuilds } from "@/hooks/use-lootlog-guilds";
import { ScrollArea } from "@/components/ui/scroll-area";
import { SingleNotification } from "@/features/notifications/components/single-notification";
import { useNotificationGuildMembers } from "@/features/notifications/hooks/use-notification-guild-members";
import {
  getNotificationSettingsKey,
  isNotificationSettingsKey,
} from "@/features/notifications/utils/get-notification-settings-key";
import {
  useCurrentUserNotificationMutes,
  updateNotificationMutes,
} from "@/lib/settings-persistence/use-notification-mutes";
import {
  buildCurrentCharacterPayload,
  getGuildNamesById,
} from "@/lib/api/generated-helpers";
import { useApplyToReadyRoom } from "@lootlog/client/main";

import {
  type StoredNotification,
  useNotificationsStore,
} from "@/store/notifications.store";
import { useReadyRoomsCache } from "@/features/party-finder/hooks/use-ready-rooms-cache";
import { useWindowsStore } from "@/store/windows.store";
import type { NotificationsSettings } from "@lootlog/schema/account-preferences";
import type { NpcTypeColors } from "@lootlog/schema/npc-appearance";
import { decodePartyReadyRoomProjection } from "@lootlog/schema/party-ready-room";
import { type FC, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { showRuntimeMessage } from "@/lib/margonem-runtime/adapters/legacy-ui-runtime-adapter";
import { getFixedT } from "@/i18n/translation";

type NotificationsListProps = {
  notifications: StoredNotification[];
  npcTypeColors?: NpcTypeColors;
  settings?: Partial<NotificationsSettings>;
};

const EMPTY_NOTIFICATION_SETTINGS: Partial<NotificationsSettings> = {};

const INITIAL_BULK_RENDER_COUNT = 2;

const EMPTY_ROW_TOPS: ReadonlyMap<string, number> = new Map();

type NotificationMovement = { row: HTMLElement; offset: number };

function measureNotifications(
  listContent: HTMLElement,
  viewportTop: number,
  viewportBottom: number,
  previousRowTops: ReadonlyMap<string, number>,
) {
  const nextRowTops = new Map<string, number>();
  const movements: NotificationMovement[] = [];

  for (const row of listContent.children) {
    if (!(row instanceof HTMLElement)) continue;
    const listKey = row.dataset.lootlogNotificationListKey;

    if (listKey === undefined) continue;
    const top = row.offsetTop;
    nextRowTops.set(listKey, top);
    const previousTop = previousRowTops.get(listKey);

    if (
      previousTop === undefined ||
      previousTop === top ||
      top >= viewportBottom ||
      top + row.offsetHeight <= viewportTop
    ) {
      continue;
    }

    movements.push({ row, offset: previousTop - top });
  }

  return { nextRowTops, movements };
}

function animateMovedNotifications(movements: NotificationMovement[]) {
  for (const { row, offset } of movements) {
    row.animate(
      [
        { transform: `translateY(${offset}px)` },
        { transform: "translateY(0)" },
      ],
      {
        duration: MOTION_DURATION_MS.medium,
        easing: MOTION_EASING.enter,
      },
    );
  }
}

export const NotificationsList: FC<NotificationsListProps> = ({
  notifications,
  npcTypeColors,
  settings = EMPTY_NOTIFICATION_SETTINGS,
}) => {
  const {
    guildsQuery: { data: guilds },
  } = useLootlogGuilds();

  const guildNamesById = getGuildNamesById(guilds);
  const notificationsCount = notifications.length;

  const [fullyRenderedAnimationCycle, setFullyRenderedAnimationCycle] =
    useState(-1);

  const [manuallyLeavingNotificationIds, setManuallyLeavingNotificationIds] =
    useState<ReadonlySet<string>>(() => new Set());

  const manualRemovalTimeoutsRef = useRef(new Map<string, number>());
  const membersByGuildId = useNotificationGuildMembers(notifications);
  const { isReady: isMutesReady, mutes } = useCurrentUserNotificationMutes();

  const { isPending: isJoiningReadyRoom, mutate: applyToReadyRoom } =
    useApplyToReadyRoom();

  const { mergeProjection: mergeReadyRoomProjection } = useReadyRoomsCache();

  const setOpen = useWindowsStore((state) => state.setOpen);
  const scrollViewportRef = useRef<HTMLDivElement | null>(null);
  const listContentRef = useRef<HTMLDivElement | null>(null);

  const {
    clearNotifications,
    latestNotificationAnimationCycle,
    latestPresentationStartedEmpty,
    notificationAutoHideByListKey,
    pauseNotificationAutoHide,
    removeNotification,
    resumeNotificationAutoHide,
  } = useNotificationsStore(
    useShallow((state) => ({
      clearNotifications: state.clearNotifications,
      latestNotificationAnimationCycle: state.latestNotificationAnimationCycle,
      latestPresentationStartedEmpty: state.latestPresentationStartedEmpty,
      notificationAutoHideByListKey: state.notificationAutoHideByListKey,
      pauseNotificationAutoHide: state.pauseNotificationAutoHide,
      removeNotification: state.removeNotification,
      resumeNotificationAutoHide: state.resumeNotificationAutoHide,
    })),
  );

  const motionEnabled = useAnimationEffects();

  const shouldStageBulkRender =
    notificationsCount > INITIAL_BULK_RENDER_COUNT &&
    latestPresentationStartedEmpty &&
    fullyRenderedAnimationCycle !== latestNotificationAnimationCycle;

  const renderedNotifications = shouldStageBulkRender
    ? notifications.slice(0, INITIAL_BULK_RENDER_COUNT)
    : notifications;

  const hasRows = renderedNotifications.length > 0;

  const renderedListKeys =
    motionEnabled && hasRows
      ? renderedNotifications
          .map((notification) => notification.listKey)
          .join("\n")
      : null;

  const layoutRef = useRef<{
    cycle: number;
    keys: string | null;
    tops: ReadonlyMap<string, number>;
  }>({
    cycle: latestNotificationAnimationCycle,
    keys: null,
    tops: EMPTY_ROW_TOPS,
  });

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- measures and moves rows after the browser lays out the new list, before paint
  useLayoutEffect(() => {
    const layout = layoutRef.current;

    if (renderedListKeys === null) {
      layout.keys = null;
      layout.tops = EMPTY_ROW_TOPS;
    }

    const scrollToTop =
      latestNotificationAnimationCycle !== 0 &&
      latestNotificationAnimationCycle !== layout.cycle;

    const measure = renderedListKeys !== layout.keys;

    if (!hasRows || (!measure && !scrollToTop)) return;
    const listContent = listContentRef.current;
    const viewport = scrollViewportRef.current;

    if (!listContent || !viewport) return;

    const observer = new ResizeObserver(() => {
      observer.disconnect();
      const top = viewport.scrollTop;

      const measured = measure
        ? measureNotifications(
            listContent,
            top,
            top + viewport.clientHeight,
            layout.tops,
          )
        : null;

      if (scrollToTop && top !== 0)
        viewport.scrollTo({ top: 0, behavior: "auto" });
      layout.cycle = latestNotificationAnimationCycle;

      if (!measured) return;
      layout.keys = renderedListKeys;
      layout.tops = measured.nextRowTops;
      animateMovedNotifications(measured.movements);
    });

    observer.observe(listContent);

    return () => observer.disconnect();
  }, [hasRows, latestNotificationAnimationCycle, renderedListKeys]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- animation frame and timer that stage a bulk render after the first paint
  useEffect(() => {
    if (!shouldStageBulkRender) {
      return;
    }

    let timeoutId: number | null = null;

    const animationFrameId = requestAnimationFrame(() => {
      timeoutId = window.setTimeout(() => {
        setFullyRenderedAnimationCycle(latestNotificationAnimationCycle);
      }, 0);
    });

    return () => {
      cancelAnimationFrame(animationFrameId);

      if (timeoutId !== null) {
        window.clearTimeout(timeoutId);
      }
    };
  }, [latestNotificationAnimationCycle, shouldStageBulkRender]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- clears pending manual removal timers on unmount and removes their notifications
  useEffect(
    () => () => {
      for (const [
        notificationId,
        timeoutId,
      ] of manualRemovalTimeoutsRef.current) {
        window.clearTimeout(timeoutId);
        removeNotification(notificationId);
      }

      manualRemovalTimeoutsRef.current.clear();
    },
    [removeNotification],
  );

  const handleJoinReadyRoom = (notification: StoredNotification) => {
    const reportJoinFailure = () =>
      showRuntimeMessage(getFixedT("chat")("gatherings.applyFailed"));

    const character = buildCurrentCharacterPayload();

    if (!character) {
      reportJoinFailure();

      return;
    }

    applyToReadyRoom(
      {
        pathParams: {
          notificationId: notification.notificationId,
        },
        data: {
          world: notification.world,
          character,
        },
      },
      {
        onSuccess: (projection) => {
          if (projection.schemaVersion !== 3) return;
          mergeReadyRoomProjection(decodePartyReadyRoomProjection(projection));
          setOpen("notifications", false);
          setOpen("chat", true);
          clearNotifications();
        },
        onError: reportJoinFailure,
      },
    );
  };

  const handleRemoveNotification = (notificationId: string) => {
    if (!motionEnabled) {
      removeNotification(notificationId);

      return;
    }

    if (manualRemovalTimeoutsRef.current.has(notificationId)) return;

    setManuallyLeavingNotificationIds((currentIds) => {
      const nextIds = new Set(currentIds);
      nextIds.add(notificationId);

      return nextIds;
    });

    const timeoutId = window.setTimeout(() => {
      manualRemovalTimeoutsRef.current.delete(notificationId);
      removeNotification(notificationId);
      setManuallyLeavingNotificationIds((currentIds) => {
        if (!currentIds.has(notificationId)) return currentIds;
        const nextIds = new Set(currentIds);
        nextIds.delete(notificationId);

        return nextIds;
      });
    }, MOTION_DURATION_MS.short);

    manualRemovalTimeoutsRef.current.set(notificationId, timeoutId);
  };

  const getNotificationRow = (notification: StoredNotification) => {
    const settingsKey = getNotificationSettingsKey(notification);

    const categorySettings = isNotificationSettingsKey(settingsKey)
      ? settings[settingsKey]
      : undefined;

    return (
      <SingleNotification
        npcTypeColors={npcTypeColors}
        notification={notification}
        guildNamesById={guildNamesById}
        guildMember={
          membersByGuildId[notification.guildId]?.[notification.discordId]
        }
        autoHideState={notificationAutoHideByListKey[notification.listKey]}
        categorySettings={categorySettings}
        animationEffectsEnabled={motionEnabled}
        isJoiningReadyRoom={isJoiningReadyRoom}
        isMutesReady={isMutesReady}
        mutes={mutes}
        onJoinReadyRoom={handleJoinReadyRoom}
        onPauseAutoHide={pauseNotificationAutoHide}
        onRemoveNotification={handleRemoveNotification}
        onResumeAutoHide={resumeNotificationAutoHide}
        onUpdateMutes={updateNotificationMutes}
        showCloseButton={notificationsCount > 1}
      />
    );
  };

  return (
    <ScrollArea
      ref={scrollViewportRef}
      className="ll:h-full ll:max-h-[inherit] ll:w-full"
    >
      <div ref={listContentRef} className="ll:flex ll:w-full ll:flex-col">
        {renderedNotifications.map((notification) => {
          let animationClassName = "ll:w-full";

          if (motionEnabled) {
            animationClassName = manuallyLeavingNotificationIds.has(
              notification.notificationId,
            )
              ? "ll:pointer-events-none ll:w-full ll:animate-out ll:fade-out-0 ll:slide-out-to-right-3 ll:duration-short ll:ease-exit"
              : "ll-row-enter ll:w-full";
          }

          return (
            <div
              key={notification.listKey}
              data-lootlog-notification-id={notification.notificationId}
              data-lootlog-notification-list-key={notification.listKey}
              className={animationClassName}
            >
              {getNotificationRow(notification)}
            </div>
          );
        })}
      </div>
    </ScrollArea>
  );
};
