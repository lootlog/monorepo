import { useEffect, useEffectEvent } from "react";
import { Schema } from "effect";
import {
  NotificationGoingUpdateSchema,
  type NotificationGoingUpdate,
  type NotificationGoingPlayer,
} from "@lootlog/schema/notification-going";
import { useSocket } from "@/contexts/socket-context";
import { canReadNotification } from "@/features/notifications/notification-access-policy";
import { useCurrentGameAccountNotificationSettings } from "@/hooks/use-current-game-account-notification-settings";
import { useSession } from "@/hooks/auth/use-session";
import { getFixedT } from "@/i18n/translation";
import { showRuntimeMessage } from "@/lib/margonem-runtime/adapters/legacy-ui-runtime-adapter";
import {
  selectNotificationGoing,
  useNotificationGoingStore,
} from "@/store/notification-going.store";
import {
  getNpcWorldKey,
  useNotificationsStore,
} from "@/store/notifications.store";
import type { TimerUpdated } from "@lootlog/protocol/realtime/organization-events";

const REPLY_SETTLE_MS = 1_500;

const t = getFixedT("notifications");

const isGoingUpdate = Schema.is(NotificationGoingUpdateSchema);

const markKilledNpc = (timer: TimerUpdated) => {
  if (timer.wasReset || timer.deletedAt !== null) return;

  useNotificationsStore.getState().markNpcKilled({
    guildId: timer.guildId,
    world: timer.world,
    npcId: timer.npcId,
    killedAtMs: Date.parse(timer.updatedAt),
  });
};

const applyGoingUpdate = (
  update: NotificationGoingUpdate,
  reporterId: string | undefined,
  onChange: (player: NotificationGoingPlayer, going: boolean) => void,
) => {
  if (!isGoingUpdate(update)) return;

  const previous = useNotificationGoingStore.getState();
  previous.setGuildGoing(
    update.notificationId,
    update.guildId,
    update.going,
    update.npcId === undefined
      ? undefined
      : getNpcWorldKey(update.npcId, update.world),
  );

  if (!reporterId || update.reporterUserId !== reporterId) return;

  const scope = { notificationIds: [update.notificationId] };

  const left = new Map(
    selectNotificationGoing(previous, scope).map((player) => [
      player.userId,
      player,
    ]),
  );

  for (const player of selectNotificationGoing(
    useNotificationGoingStore.getState(),
    scope,
  )) {
    if (!left.delete(player.userId)) onChange(player, true);
  }

  for (const player of left.values()) onChange(player, false);
};

export const useNotificationGoingSocket = () => {
  const { socket, connected, joined } = useSocket();
  const { data: session } = useSession();
  const { isReady, settings } = useCurrentGameAccountNotificationSettings();

  const reporterId = settings.goingReplies.show ? session?.user?.id : undefined;

  const showReply = useEffectEvent(
    (update: NotificationGoingUpdate, nick: string, going: boolean) => {
      if (
        !isReady ||
        !socket ||
        reporterId !== update.reporterUserId ||
        !canReadNotification(socket.getAccessPolicy(), update)
      )
        return;

      showRuntimeMessage(
        t(going ? "going.reporterJoined" : "going.reporterLeft", {
          nick,
          npc: update.npcName,
        }),
      );
    },
  );

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- gateway listeners and pending reporter messages belong to the current session
  useEffect(() => {
    if (!connected || !joined || !socket) return;

    const pending = new Map<string, number>();

    const onUpdate = (update: NotificationGoingUpdate) => {
      applyGoingUpdate(update, reporterId, (player, going) => {
        const key = JSON.stringify([update.notificationId, player.userId]);
        const opposite = pending.get(key);

        if (opposite !== undefined) {
          window.clearTimeout(opposite);
          pending.delete(key);

          return;
        }

        const timeout = window.setTimeout(() => {
          pending.delete(key);
          showReply(update, player.nick, going);
        }, REPLY_SETTLE_MS);

        pending.set(key, timeout);
      });
    };

    socket.on("notification.going", onUpdate);
    socket.on("timer.created", markKilledNpc);

    return () => {
      socket.off("notification.going", onUpdate);
      socket.off("timer.created", markKilledNpc);

      for (const timeout of pending.values()) window.clearTimeout(timeout);
    };
  }, [connected, joined, socket, reporterId]);
};
