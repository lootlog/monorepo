import { create } from "zustand";
import type { SpawnSpot } from "./spot-check";

type HeroRunProgress = {
  mapId: number | undefined;
  total: number;
  unseen: readonly SpawnSpot[];
};

export const NO_HERO_RUN_PROGRESS: HeroRunProgress = {
  mapId: undefined,
  total: 0,
  unseen: [],
};

export const useHeroRunProgressStore = create<HeroRunProgress>()(
  () => NO_HERO_RUN_PROGRESS,
);
