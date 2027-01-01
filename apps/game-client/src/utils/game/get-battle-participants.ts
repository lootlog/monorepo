import { normalizeNpcIcon } from "@lootlog/domain/npc-icon";
import type {
  RuntimeGameSnapshot,
  RuntimeIngressSnapshot,
} from "@/lib/margonem-runtime/runtime.types";
import { useGameStore } from "@/store/game.store";
import { useNpcsStore } from "@/store/npcs.store";
import type { BattleMap, BattleContext } from "@/store/game-store/battle.store";

export type PartyMember = {
  id: number;
  name: string;
  icon: string;
  hpp?: number;
  prof: string;
  lvl: number;
  accountId: number;
};

export type Npc = {
  id: number;
  runtimeId: number;
  templateId: number | null;
  name: string;
  icon: string;
  hpp?: number;
  prof: string;
  lvl: number;
  wt: number;
  location: string;
  mapId?: number;
  x?: number;
  y?: number;
  type: number;
  isHeroFromEvent?: boolean;
};

function isCurrentBattleMap(map: BattleMap | null) {
  if (!map) return true;
  const { game, mapEpoch } = useGameStore.getState();

  return map.epoch === mapEpoch && map.id === game?.map.id;
}

export function getBattleMapNpc(
  id: number,
  map: BattleMap | null,
  ingress?: RuntimeIngressSnapshot,
) {
  if ((!map || map.id === ingress?.game?.map.id) && ingress?.npcsById[id])
    return ingress.npcsById[id];

  return isCurrentBattleMap(map)
    ? useNpcsStore.getState().getMapNpc(id)
    : undefined;
}

export const getBattleParticipants = (
  { battleWarriors, battleMap }: BattleContext,
  game: RuntimeGameSnapshot,
) => {
  const onBattleMap = isCurrentBattleMap(battleMap);
  const map = battleMap && !onBattleMap ? battleMap : game.map;
  const party: PartyMember[] = [];
  const npcs: Npc[] = [];

  Object.entries(battleWarriors).forEach(([key, value]) => {
    if (key.startsWith("-")) {
      const runtimeId = value.originalId;

      const npcData = value.mapNpc ?? getBattleMapNpc(runtimeId, battleMap);

      if (!npcData) {
        npcs.push({
          id: runtimeId,
          runtimeId,
          templateId: null,
          name: value.name,
          icon: normalizeNpcIcon(value.icon),
          hpp: value.hpp,
          prof: value.prof,
          lvl: value.lvl,
          wt: value.wt,
          location: map.name,
          type: value.type,
        });

        return;
      }

      npcs.push({
        id: npcData.templateId ?? runtimeId,
        runtimeId,
        templateId: npcData.templateId,
        name: npcData.name,
        icon: npcData.icon,
        hpp: value.hpp,
        prof: npcData.profession,
        lvl: npcData.level,
        wt: npcData.weight,
        location: map.name,
        mapId: map.id,
        x: npcData.x,
        y: npcData.y,
        type: npcData.type,
        isHeroFromEvent: npcData.isHeroFromEvent,
      });

      return;
    }

    party.push({
      id: value.originalId,
      name: value.name,
      icon: value.icon,
      hpp: value.hpp,
      prof: value.prof,
      lvl: value.lvl,
      accountId: value.accountId ?? 0,
    });
  });

  return { party, npcs, map, onBattleMap };
};
