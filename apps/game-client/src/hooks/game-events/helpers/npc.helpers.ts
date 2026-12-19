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
