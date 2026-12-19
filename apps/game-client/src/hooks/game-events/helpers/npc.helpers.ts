import { NpcType } from "@/api/npcs.api";
import type { RuntimeNpc } from "@/lib/margonem-runtime/runtime.types";
import { getNpcType } from "@lootlog/domain/npc-type";
import type { GameNpcWithLocation } from "@/store/npc-detector.store";
import type { NpcTpl } from "@lootlog/margonem/npc-tpl-manager";

export const composeNpcFromEvent = (
  npc: Pick<GameNpcWithLocation, "id" | "x" | "y" | "resp_rand">,
  tpl: Omit<NpcTpl, "id">,
  icon: string,
  location: string,
): GameNpcWithLocation => ({
  id: npc.id,
  x: npc.x,
  y: npc.y,
  resp_rand: npc.resp_rand,
  icon,
  nick: tpl.nick,
  prof: tpl.prof,
  wt: tpl.wt,
  lvl: tpl.lvl,
  type: tpl.type,
  isHeroFromEvent: tpl.isHeroFromEvent,
  location,
  notificationSentAt: null,
});

export const getRuntimeNpcType = (data: RuntimeNpc): NpcType =>
  getNpcType(NpcType, {
    wt: data.weight,
    prof: data.profession,
    type: data.type,
    icon: data.icon,
    isHeroFromEvent: data.isHeroFromEvent,
    name: data.name,
  });
