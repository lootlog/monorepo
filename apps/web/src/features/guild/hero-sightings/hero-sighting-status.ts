import type {
  HeroSightingResponseDto,
  TimerResponseDto,
} from "@lootlog/client/main";
import { isCurrentHeroSighting } from "@lootlog/domain/hero-sightings";

export type HeroSightingStatus =
  | "ROAMING"
  | "SPAWNING"
  | "STALE"
  | "PROBABLY_KILLED"
  | "KILLED"
  | "WITHDRAWN"
  | "CLOSED";

export const getHeroSightingStatus = (
  sighting: HeroSightingResponseDto,
  now: number,
  timer: TimerResponseDto | undefined,
): HeroSightingStatus => {
  if (sighting.closedAt !== null) return sighting.closeReason ?? "CLOSED";

  if (!isCurrentHeroSighting(sighting, now, timer)) return "STALE";

  return sighting.state;
};

export const HERO_SIGHTING_GROUPS = [
  "SPAWNING",
  "ROAMING",
  "STALE",
  "CLOSED",
] as const;

export type HeroSightingGroup = (typeof HERO_SIGHTING_GROUPS)[number];

export const getHeroSightingGroup = (
  status: HeroSightingStatus,
): HeroSightingGroup =>
  status === "KILLED" || status === "PROBABLY_KILLED" || status === "WITHDRAWN"
    ? "CLOSED"
    : status;
