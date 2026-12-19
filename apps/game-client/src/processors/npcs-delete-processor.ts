import { getRuntimeNpcType } from "@/hooks/game-events/helpers/npc.helpers";
import { SpecialE2 } from "@/constants/special-e2";
import { NpcType } from "@/api/npcs.api";
import { isHeroTrackerName, MIN_TIMER_NPC_WT } from "@lootlog/domain/npc-type";
import { MIN_RESP_BASE_SECONDS } from "@lootlog/domain/timers";
import { useNotificationsStore } from "@/store/notifications.store";
import { useNpcDetectorStore } from "@/store/npc-detector.store";
import type { GameEvent } from "@lootlog/margonem/game-events";
import type { GameVersion } from "@lootlog/schema/game-version";
import type { RuntimeIngressSnapshot } from "@/lib/margonem-runtime/runtime.types";
import { isSignedOut } from "@/lib/auth-client";
import { createAutoTimer } from "@/api/timers.api";
import { logSkippedAction } from "@/lib/logs/log-actions";
import { getFreshCharacterCatchingGuildIds } from "@/hooks/api/use-lootlog-characters-config";
import { isWithinHeroRadius, isWithinHeroSight } from "@/utils/game/hero-sight";

const KILL_SIGHT_MARGIN_TILES = 1;

const REGULAR_HERO_SIGHT_RADIUS_TILES = 12;

type TilePosition = { readonly x: number; readonly y: number };

const isKillInSight = (
  npcType: NpcType,
  npc: TilePosition,
  hero: TilePosition,
  visibility: number,
): boolean =>
  npcType === NpcType.EVENT_HERO ||
  (isWithinHeroSight(npc, hero, visibility, KILL_SIGHT_MARGIN_TILES) &&
    (npcType !== NpcType.HERO ||
      isWithinHeroRadius(
        npc,
        hero,
        REGULAR_HERO_SIGHT_RADIUS_TILES - KILL_SIGHT_MARGIN_TILES,
      )));

function collectDeletions(
  deletions: NonNullable<GameEvent["npcs_del"]>,
  ingress: RuntimeIngressSnapshot | undefined,
  heroPosition: TilePosition | undefined | null,
  hasNotifications: boolean,
) {
  const game = ingress?.game;
  const deletedNpcIds: number[] = [];
  const killedNpcIds: number[] = [];
  const timers = [];

  for (const deletion of deletions) {
    deletedNpcIds.push(deletion.id);
    const data = ingress?.npcsById[deletion.id];

    if (!data) {
      if (hasNotifications) killedNpcIds.push(deletion.id);
      continue;
    }

    const { respBaseSeconds } = deletion;

    const canTime =
      respBaseSeconds &&
      (data.weight >= MIN_TIMER_NPC_WT || isHeroTrackerName(data.name));

    if (!canTime && !hasNotifications) continue;
    const npcType = getRuntimeNpcType(data);

    const npcLeftSight =
      game &&
      heroPosition &&
      !isKillInSight(npcType, data, heroPosition, game.map.visibility);

    if (hasNotifications && !npcLeftSight) killedNpcIds.push(deletion.id);

    if (canTime && respBaseSeconds)
      timers.push({ data, respBaseSeconds, npcLeftSight, npcType });
  }

  return { deletedNpcIds, killedNpcIds, timers };
}

export class NpcsDeleteProcessor {
  handle(event: GameEvent, ingress?: RuntimeIngressSnapshot): void {
    if (!event.npcs_del?.length) return;

    const game = ingress?.game;
    const world = game?.world ?? "unknown";
    const npcDetectorStore = useNpcDetectorStore.getState();
    const notificationsStore = useNotificationsStore.getState();

    const heroPosition = game && {
      x: event.h?.x ?? game.hero.x,
      y: event.h?.y ?? game.hero.y,
    };

    const { deletedNpcIds, killedNpcIds, timers } = collectDeletions(
      event.npcs_del,
      ingress,
      heroPosition,
      notificationsStore.notifications.length > 0,
    );

    npcDetectorStore.removeNpc(deletedNpcIds);

    if (killedNpcIds.length)
      notificationsStore.removeNotificationsByNpcIds(killedNpcIds, world);

    if (!timers.length) return;

    let timerContext: {
      accountId: string;
      characterId: string;
      catchingGuildIds: readonly string[] | undefined;
      gameVersion: GameVersion | null;
      mapId: number;
      mapName: string;
    } | null = null;

    const getTimerContext = () => {
      if (timerContext) return timerContext;

      if (!game || isSignedOut()) return null;

      const accountId = game.hero.accountId;
      const characterId = game.hero.characterId;
      const map = game.map;

      const catchingGuildIds = getFreshCharacterCatchingGuildIds(
        accountId,
        characterId,
      );

      timerContext = {
        accountId,
        characterId,
        catchingGuildIds,
        gameVersion: game.gameVersion,
        mapId: map.id,
        mapName: map.name,
      };

      return timerContext;
    };

    timers.forEach(({ data, respBaseSeconds, npcLeftSight, npcType }) => {
      const skip = (reason: string) =>
        logSkippedAction({
          actionType: "create_timer",
          payload: {
            world,
            npc: { id: data.id, name: data.name, lvl: data.level },
            respBaseSeconds,
          },
          reason,
        });

      if (respBaseSeconds < MIN_RESP_BASE_SECONDS) {
        skip("respawn-below-minimum");

        return;
      }

      if (npcLeftSight) {
        skip("left-sight");

        return;
      }

      if (game?.hero.stasis) {
        skip("stasis");

        return;
      }

      const context = getTimerContext();

      if (!context) {
        skip(game ? "signed-out" : "missing-game");

        return;
      }

      const elite2Name = SpecialE2.get(String(context.mapId)) || data.name;

      const npcName = npcType === NpcType.ELITE2 ? elite2Name : data.name;

      if (context.catchingGuildIds?.length === 0) {
        skip("no-catching-organization");

        return;
      }

      createAutoTimer({
        respawnRandomness: data.respawnRandomness,
        respBaseSeconds,
        characterId: context.characterId,
        accountId: context.accountId,
        world,
        gameVersion: context.gameVersion ?? undefined,
        npc: {
          icon: data.icon,
          id: data.id,
          templateId: data.templateId,
          prof: data.profession,
          wt: data.weight,
          hpp: 0,
          type: data.type,
          isHeroFromEvent: data.isHeroFromEvent,
          lvl: data.level,
          name: npcName,
          location: context.mapName,
          mapId: context.mapId,
          x: data.x,
          y: data.y,
        },
      }).catch((error) => {
        console.warn("[NpcsDeleteProcessor] Failed to create timer:", error);
      });
    });
  }
}
