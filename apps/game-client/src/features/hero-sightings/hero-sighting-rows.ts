import type { HeroSightingResponseDto } from "@lootlog/client/main";
import {
  isHeroSightingArchived,
  isSightedHeroTimer,
} from "@lootlog/domain/hero-sightings";
import type { Timer } from "@/api/timers.api";

type HeroSightingClaim = HeroSightingResponseDto["claims"][number];

type HeroSightingMember = HeroSightingResponseDto["detectedBy"];

export const isWithdrawableHeroSighting = (
  sighting: HeroSightingResponseDto,
  userId: string | undefined,
): boolean =>
  sighting.manual &&
  sighting.closedAt === null &&
  userId !== undefined &&
  sighting.detectedBy.userId === userId;

export type HeroSightingRow = {
  readonly key: string;
  readonly world: string;
  readonly hero: HeroSightingResponseDto["hero"];
  readonly state: HeroSightingResponseDto["state"];
  readonly mapName: string;
  readonly lastSeenAt: string;
  readonly closeReason: HeroSightingResponseDto["closeReason"];
  readonly archived: boolean;
  readonly isCurrent: boolean;
  readonly detectedBy: HeroSightingMember;
  readonly manual: boolean;
  readonly refreshedBy: HeroSightingMember | null;
  readonly claims: readonly HeroSightingClaim[];
  readonly sightings: readonly HeroSightingResponseDto[];
};

type HeroSightingRowContext = {
  readonly guildId: string | undefined;
  readonly now: number;
  readonly timers?: readonly Timer[];
  readonly showOlder?: boolean;
  readonly isGrouping: boolean;
};

const getRowKey = (
  sighting: HeroSightingResponseDto,
  isGrouping: boolean,
  archived: boolean,
) =>
  JSON.stringify([
    isGrouping ? null : sighting.guildId,
    archived,
    sighting.hero.key,
    sighting.state,
    sighting.mapName,
    sighting.closedAt === null,
  ]);

const getMemberKey = (guildId: string, member: HeroSightingMember) =>
  member.userId ?? `${guildId}:${member.memberId}`;

export const getHeroSightingRefresher = (
  sighting: HeroSightingResponseDto,
): HeroSightingMember | null =>
  sighting.lastSeenBy.memberId === sighting.detectedBy.memberId
    ? null
    : sighting.lastSeenBy;

const compareInstants = (a: string, b: string) => Date.parse(a) - Date.parse(b);

const toRow = (
  key: string,
  archived: boolean,
  sightings: HeroSightingResponseDto[],
): HeroSightingRow => {
  const [first] = sightings.toSorted((a, b) =>
    compareInstants(a.firstSeenAt, b.firstSeenAt),
  );

  if (!first) throw new Error("A hero sighting row needs a sighting");

  const latest = sightings.reduce((newest, sighting) =>
    compareInstants(sighting.lastSeenAt, newest.lastSeenAt) > 0
      ? sighting
      : newest,
  );

  const isRefreshedByDetector =
    getMemberKey(latest.guildId, latest.lastSeenBy) ===
    getMemberKey(first.guildId, first.detectedBy);

  const claims = new Map<string, HeroSightingClaim>();

  for (const sighting of sightings)
    for (const claim of sighting.claims) {
      const claimerKey = getMemberKey(sighting.guildId, claim.member);

      if (!claims.has(claimerKey)) claims.set(claimerKey, claim);
    }

  return {
    key,
    world: first.world,
    hero: first.hero,
    state: first.state,
    mapName: first.mapName,
    lastSeenAt: latest.lastSeenAt,
    closeReason: first.closeReason,
    archived,
    isCurrent: first.closedAt === null,
    detectedBy: first.detectedBy,
    manual: first.manual,
    refreshedBy: isRefreshedByDetector ? null : latest.lastSeenBy,
    claims: [...claims.values()].toSorted((a, b) =>
      compareInstants(a.createdAt, b.createdAt),
    ),
    sightings,
  };
};

export const projectHeroSightingRows = (
  sightings: readonly HeroSightingResponseDto[],
  { guildId, isGrouping, now, timers, showOlder }: HeroSightingRowContext,
): HeroSightingRow[] => {
  const groups = new Map<
    string,
    { archived: boolean; entries: HeroSightingResponseDto[] }
  >();

  for (const sighting of sightings) {
    if (!isGrouping && sighting.guildId !== guildId) continue;

    const timer =
      sighting.state === "SPAWNING"
        ? timers?.find((candidate) => isSightedHeroTimer(candidate, sighting))
        : undefined;

    const archived = isHeroSightingArchived(sighting, now, timer);

    if (archived && !showOlder) continue;
    const key = getRowKey(sighting, isGrouping, archived);
    const group = groups.get(key);

    if (group) group.entries.push(sighting);
    else groups.set(key, { archived, entries: [sighting] });
  }

  return [...groups]
    .map(([key, group]) => toRow(key, group.archived, group.entries))
    .toSorted(
      (a, b) =>
        Number(a.archived) - Number(b.archived) ||
        Number(b.isCurrent) - Number(a.isCurrent) ||
        Number(b.isCurrent && b.state === "SPAWNING") -
          Number(a.isCurrent && a.state === "SPAWNING") ||
        compareInstants(b.lastSeenAt, a.lastSeenAt),
    );
};
