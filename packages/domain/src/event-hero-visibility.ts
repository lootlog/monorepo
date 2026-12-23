import { createAccessPolicy } from "./access-policy.js";
import { Capability } from "@lootlog/schema/permissions";

interface EventHeroWithLevel {
  npcLvl: number | null;
}

type EventHeroVisibilityRole = {
  lvlRangeFrom: number | null;
  lvlRangeTo: number | null;
};

const DEFAULT_MAP_CHECK_MINUTES = 10;

export const eventMapCheckMs = (minutes = DEFAULT_MAP_CHECK_MINUTES): number =>
  minutes * 60_000;

export function canViewEventHero(
  hero: EventHeroWithLevel,
  roles: readonly EventHeroVisibilityRole[],
  permissions: readonly Capability[],
): boolean {
  if (
    createAccessPolicy({ capabilities: permissions }).allows(Capability.ADMIN)
  ) {
    return true;
  }

  const heroLevel = hero.npcLvl;

  if (heroLevel === null || heroLevel === 0) {
    return true;
  }

  return roles.some(
    (role) =>
      (role.lvlRangeFrom ?? 0) <= heroLevel &&
      (role.lvlRangeTo ?? 500) >= heroLevel,
  );
}

export function filterHeroesByLevel<T extends EventHeroWithLevel>(
  heroes: T[],
  roles: readonly EventHeroVisibilityRole[],
  permissions: readonly Capability[],
): T[] {
  return heroes.filter((hero) => canViewEventHero(hero, roles, permissions));
}

export function isGuardLevelEligible(
  target: {
    npcLvl?: number | null;
    npcType?: string;
    minCharacterLevel?: number | null;
    maxCharacterLevel?: number | null;
  },
  characterLevel: number,
  dropDestroyLevel?: number,
) {
  const level = target.npcLvl ?? 0;
  let minimum = 1;

  if (target.npcType === "HERO") {
    minimum = level >= 100 ? level - 50 : Math.floor(level / 2);

    if (
      level > 0 &&
      level < 250 &&
      dropDestroyLevel !== undefined &&
      characterLevel > level + dropDestroyLevel
    ) {
      return false;
    }
  }

  return (
    characterLevel >= Math.max(1, minimum, target.minCharacterLevel ?? 1) &&
    (target.maxCharacterLevel === null ||
      target.maxCharacterLevel === undefined ||
      characterLevel <= target.maxCharacterLevel)
  );
}

type GuardPolicy = {
  guardMode: "ASSIGNED" | "ACTIVE_ASSIGNED" | "AUTOMATIC";
  rollover: "KEEP" | "CONFIRM" | "CLEAR";
  minCharacterLevel: number | null;
  maxCharacterLevel: number | null;
  firstSpawnEligibility: "ON_MAP" | "ASSIGNED" | "ONLINE_ON_WORLD";
  firstSpawnPoints: number | null;
  pointsMultiplier: number;
};

type OpenWindowPolicy = {
  [K in keyof GuardPolicy as `active${Capitalize<K>}`]?: GuardPolicy[K];
};

export function activeEventTarget<
  T extends OpenWindowPolicy & Partial<GuardPolicy>,
>(target: T) {
  if (target.activeGuardMode === undefined) return target;

  const {
    activeRollover: rollover = target.rollover,
    activeMinCharacterLevel: minCharacterLevel = target.minCharacterLevel,
    activeMaxCharacterLevel: maxCharacterLevel = target.maxCharacterLevel,
    activeFirstSpawnEligibility:
      firstSpawnEligibility = target.firstSpawnEligibility,
    activeFirstSpawnPoints: firstSpawnPoints = target.firstSpawnPoints,
    activePointsMultiplier: pointsMultiplier = target.pointsMultiplier,
  } = target;

  return {
    ...target,
    guardMode: target.activeGuardMode,
    rollover,
    minCharacterLevel,
    maxCharacterLevel,
    firstSpawnEligibility,
    firstSpawnPoints,
    pointsMultiplier,
  };
}
