import type { HeroRunResponseDto } from "@lootlog/client/main";
import {
  HERO_RUN_LATE_FIND_MS,
  isRunningHero,
} from "@lootlog/domain/hero-runs";

type HeroRunMap = HeroRunResponseDto["maps"][number];

export const orderHeroRunMaps = (
  maps: readonly HeroRunMap[],
  sightedMap: string | undefined,
): HeroRunMap[] =>
  maps.toSorted(
    (a, b) => Number(b.name === sightedMap) - Number(a.name === sightedMap),
  );

export const getNextHeroRunMap = (
  maps: readonly HeroRunMap[],
  {
    sightedMap,
    currentMapId,
    nearbyMapIds,
  }: {
    readonly sightedMap: string | undefined;
    readonly currentMapId: number | undefined;
    readonly nearbyMapIds: readonly number[];
  },
): HeroRunMap | undefined => {
  const left = maps.filter(({ visitedAt }) => visitedAt === null);

  return (
    left.find(({ name }) => name === sightedMap) ??
    left.find(({ mapId }) => mapId === currentMapId) ??
    left.find(({ mapId }) => nearbyMapIds.includes(mapId)) ??
    left[0]
  );
};

export const findTrackedHeroRun = (
  runs: readonly HeroRunResponseDto[],
  {
    userId,
    selectedGuildId,
    now,
  }: {
    readonly userId: string | undefined;
    readonly selectedGuildId: string | undefined;
    readonly now: number;
  },
): HeroRunResponseDto | undefined => {
  const candidates = runs.toSorted(
    (a, b) =>
      Number(b.guildId === selectedGuildId) -
      Number(a.guildId === selectedGuildId),
  );

  return (
    candidates.find((run) => isRunningHero(run, userId, now)) ??
    candidates.find(
      (run) =>
        run.outcome === "EMPTY" &&
        run.endedAt !== null &&
        now - Date.parse(run.endedAt) < HERO_RUN_LATE_FIND_MS &&
        userId !== undefined &&
        run.members.some(
          ({ member, leftAt }) => leftAt === null && member.userId === userId,
        ),
    )
  );
};
