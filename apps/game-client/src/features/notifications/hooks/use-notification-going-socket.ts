import { useEffect, useEffectEvent } from "react";
import { Schema } from "effect";
import {
  NotificationGoingUpdateSchema,
  type NotificationGoingUpdate,
} from "@lootlog/schema/notification-going";
import { useSocket } from "@/contexts/socket-context";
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

export const useNotificationGoingSocket = () => {
  const { socket, connected, joined } = useSocket();
  const { data: session } = useSession();
  const userId = session?.user?.id;

  const handleUpdate = useEffectEvent((update: NotificationGoingUpdate) => {
    if (!isGoingUpdate(update)) return;

    const scope = { notificationIds: [update.notificationId] };

    const previous = selectNotificationGoing(
      useNotificationGoingStore.getState(),
      scope,
    );

    useNotificationGoingStore
      .getState()
      .setGuildGoing(
        update.notificationId,
        update.guildId,
        update.going,
        update.npcId === undefined
          ? undefined
          : getNpcWorldKey(update.npcId, update.world),
      );

    if (!userId || update.reporterUserId !== userId) return;

    const current = selectNotificationGoing(
      useNotificationGoingStore.getState(),
      scope,
    );

    const t = getFixedT("notifications");
    const before = new Set(previous.map((player) => player.userId));
    const after = new Set(current.map((player) => player.userId));

    for (const player of current) {
      if (!before.has(player.userId))
        showRuntimeMessage(
          t("going.reporterJoined", { nick: player.nick, npc: update.npcName }),
        );
    }

    for (const player of previous) {
      if (!after.has(player.userId))
        showRuntimeMessage(
          t("going.reporterLeft", { nick: player.nick, npc: update.npcName }),
        );
    }
  });

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- gateway socket listeners for notification going updates
  useEffect(() => {
    if (!connected || !joined || !socket) return;

    const onUpdate = (update: NotificationGoingUpdate) => handleUpdate(update);

    socket.on("notification.going", onUpdate);
    socket.on("timer.created", markKilledNpc);

    return () => {
      socket.off("notification.going", onUpdate);
      socket.off("timer.created", markKilledNpc);
    };
  }, [connected, joined, socket]);
};
