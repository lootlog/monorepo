import { NpcType } from "@/api/npcs.api";
import type { Notification } from "@/features/notifications/hooks/use-notifications";
import type {
  PartyGatheringNotification,
  StoredNotification,
} from "@/store/notifications.store";
import { hashNpcKey } from "@lootlog/domain/npc-identity";
import { getNpcType } from "@lootlog/domain/npc-type";
import {
  isDetectorNpcType,
  type DetectorNpcType,
} from "@lootlog/schema/account-preferences";
import type {
  MutedNpcPreference,
  MutedPlayerPreference,
  NotificationMutes,
} from "@lootlog/schema/user-preferences";

type MuteableNotification =
  | Notification
  | PartyGatheringNotification
  | StoredNotification;

const getStableNpcId = (
  npcId: number,
  npcName: string,
  npcType: DetectorNpcType,
) =>
  npcType === NpcType.COLOSSUS || npcType === NpcType.HERO_TRACKER
    ? hashNpcKey(npcName)
    : Math.abs(npcId);

const getNpcMuteTarget = (notification: MuteableNotification) => {
  if (!("npc" in notification) || !notification.npc) return null;

  const { npc } = notification;

  const npcType = getNpcType({
    wt: npc.wt,
    icon: npc.icon,
    isHeroFromEvent: npc.isHeroFromEvent,
    name: npc.name,
  });

  if (!isDetectorNpcType(npcType)) return null;

  const npcId = getStableNpcId(npc.id, npc.name, npcType);

  return { npc, npcType, npcId, npcKey: `npc:${npcId}` };
};

export const getNotificationNpcMuteKey = (notification: MuteableNotification) =>
  getNpcMuteTarget(notification)?.npcKey ?? null;

export const createMutedPlayerPreference = (
  notification: MuteableNotification,
  displayName: string,
): MutedPlayerPreference => {
  return {
    discordId: notification.discordId,
    displayName,
  };
};

export const createMutedNpcPreference = (
  notification: MuteableNotification,
): MutedNpcPreference | null => {
  const target = getNpcMuteTarget(notification);

  if (!target) return null;

  const { npc, npcType, npcId, npcKey } = target;

  return {
    npcKey,
    npcId,
    name: npc.name,
    npcType,
    lvl: Math.max(1, npc.lvl),
    prof: npc.prof ?? null,
    icon: npc.icon ?? null,
  };
};

export const isNotificationMuted = (
  notification: MuteableNotification,
  mutes: NotificationMutes,
) => {
  if (
    mutes.players.some((player) => player.discordId === notification.discordId)
  ) {
    return true;
  }

  const npcKey = getNotificationNpcMuteKey(notification);

  if (!npcKey) {
    return false;
  }

  return mutes.npcs.some((npc) => npc.npcKey === npcKey);
};

const upsertByKey = <Item extends object>(
  items: readonly Item[],
  item: Item,
  key: keyof Item,
): Item[] =>
  items.some((current) => current[key] === item[key])
    ? items.map((current) =>
        current[key] === item[key] ? { ...item } : current,
      )
    : [...items, { ...item }];

export const appendMutedPlayer = (
  mutes: NotificationMutes,
  player: MutedPlayerPreference,
) => upsertByKey(mutes.players, player, "discordId");

export const appendMutedNpc = (
  mutes: NotificationMutes,
  npc: MutedNpcPreference,
) => upsertByKey(mutes.npcs, npc, "npcKey");
