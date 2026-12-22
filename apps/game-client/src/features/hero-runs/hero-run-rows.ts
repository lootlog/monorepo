import type {
  HeroRunResponseDto,
  HeroSightingResponseDto,
} from "@lootlog/client/main";
import {
  getHeroRunState,
  HERO_RUN_LATE_FIND_MS,
  isRunningHero,
  type HeroRunState,
} from "@lootlog/domain/hero-runs";
import {
  isCurrentHeroSighting,
  isSightedHeroTimer,
} from "@lootlog/domain/hero-sightings";
import { comparePolish } from "@lootlog/domain/locale";
import type { Timer } from "@/api/timers.api";
import type { PickedHero } from "./hero-runs.store";

export type HeroRunRow = {
  readonly hero: PickedHero;
  readonly timer: Timer | undefined;
  readonly state: HeroRunState<HeroRunResponseDto>;
  readonly mine: boolean;
  readonly sightedMap: string | undefined;
};

type HeroRunRowContext = {
  readonly guildId: string;
  readonly world: string;
  readonly userId: string | undefined;
  readonly now: number;
  readonly runs: readonly HeroRunResponseDto[];
  readonly timers: readonly Timer[];
  readonly sightings: readonly HeroSightingResponseDto[];
};

const rank = ({ mine, state }: HeroRunRow) =>
  mine ? 0 : state.kind === "running" ? 1 : 2;

const respawnAt = ({ timer }: HeroRunRow) =>
  timer ? Date.parse(timer.maxSpawnTime) : Number.MAX_SAFE_INTEGER;

export const projectHeroRunRows = (
  heroes: readonly PickedHero[],
  { guildId, world, userId, now, runs, timers, sightings }: HeroRunRowContext,
): HeroRunRow[] =>
  heroes
    .map((hero): HeroRunRow => {
      const scope = { guildId, world, hero };

      const isScoped = (row: typeof scope | HeroRunResponseDto) =>
        row.guildId === guildId &&
        row.world === world &&
        row.hero.key === hero.key;

      const timer = timers.find(
        (candidate) =>
          !candidate.deletedAt && isSightedHeroTimer(candidate, scope),
      );

      const state = getHeroRunState(runs.find(isScoped), timer, now);

      return {
        hero,
        timer,
        state,
        mine: state.kind === "running" && isRunningHero(state.run, userId, now),
        sightedMap: sightings.find(
          (sighting) =>
            sighting.guildId === guildId &&
            sighting.world === world &&
            sighting.hero.key === hero.key &&
            isCurrentHeroSighting(sighting, now, timer),
        )?.mapName,
      };
    })
    .toSorted(
      (a, b) =>
        rank(a) - rank(b) ||
        respawnAt(a) - respawnAt(b) ||
        comparePolish(a.hero.name, b.hero.name),
    );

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
  userId: string | undefined,
  now: number,
): HeroRunResponseDto | undefined =>
  runs.find((run) => isRunningHero(run, userId, now)) ??
  runs.find(
    (run) =>
      run.outcome === "EMPTY" &&
      run.endedAt !== null &&
      now - Date.parse(run.endedAt) < HERO_RUN_LATE_FIND_MS &&
      userId !== undefined &&
      run.members.some(
        ({ member, leftAt }) => leftAt === null && member.userId === userId,
      ),
  );
