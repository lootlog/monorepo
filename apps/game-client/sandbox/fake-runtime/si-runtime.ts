import { isGamePacket } from "@/lib/margonem-runtime/decode-game-event";
import { applyGameEvent } from "./apply-event";
import type { SandboxWorld } from "./world";

export function createSiGlobals(world: SandboxWorld) {
  return {
    g: {
      init: 5,
      npc: world.npcs,
      other: world.others,
      worldConfig: { getWorldName: () => world.world, getNpcResp: () => 1 },
    },
    hero: world.hero,
    map: world.map,
    successData(payload: string) {
      const event: unknown = JSON.parse(payload);

      if (isGamePacket(event)) applyGameEvent(world, event);
    },
  };
}
