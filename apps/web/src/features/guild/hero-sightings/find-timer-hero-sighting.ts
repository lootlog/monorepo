import type {
  HeroSightingResponseDto,
  TimerResponseDto,
} from "@lootlog/client/main";
import {
  isSightedHeroTimer,
  isHeroSightingArchived,
} from "@lootlog/domain/hero-sightings";

export const findTimerHeroSighting = (
  sightings: readonly HeroSightingResponseDto[] | undefined,
  timer: TimerResponseDto,
  now: number,
) =>
  sightings?.find(
    (sighting) =>
      sighting.closedAt === null &&
      isSightedHeroTimer(timer, sighting) &&
      !isHeroSightingArchived(sighting, now, timer),
  );

export const findHeroSightingTimer = (
  timers: readonly TimerResponseDto[] | undefined,
  sighting: HeroSightingResponseDto,
) => timers?.find((timer) => isSightedHeroTimer(timer, sighting));
