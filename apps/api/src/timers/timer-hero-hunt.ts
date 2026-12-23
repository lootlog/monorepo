import { Effect } from "effect";
import { getNpcTypeRoutingTier } from "@lootlog/schema/npc-routing";
import { closeKilledHeroRun } from "#src/hero-runs/hero-runs.data-layer";
import { closeKilledHeroSighting } from "#src/hero-sightings/hero-sightings.data-layer";

export const closeKilledHeroHunt = Effect.fnUntraced(function* (
  transaction: Parameters<typeof closeKilledHeroRun>[0],
  npcType: Parameters<typeof getNpcTypeRoutingTier>[0],
  kill: Parameters<typeof closeKilledHeroRun>[1],
) {
  if (getNpcTypeRoutingTier(npcType) !== "heroes")
    return { closedHeroSightingId: null, closedHeroRunIds: [] };

  return {
    closedHeroSightingId: yield* closeKilledHeroSighting(transaction, kill),
    closedHeroRunIds: yield* closeKilledHeroRun(transaction, kill),
  };
});
