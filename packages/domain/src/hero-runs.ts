import {
  HeroRunOutcome,
  type HeroRunOutcome as HeroRunOutcomeValue,
} from "@lootlog/schema/hero-runs";

export const HERO_RUN_IDLE_MS = 15 * 60_000;

export const HERO_RUN_REPEAT_MS = 10 * 60_000;

export const HERO_RUN_LATE_FIND_MS = 5 * 60_000;

export const HERO_RUN_HISTORY_LIMIT = 50;

export const HERO_RUN_BOARD_MS = 24 * 60 * 60_000;

type TimedRun = {
  readonly lastActivityAt: string;
  readonly endedAt: string | null;
};

type FinishedRun = TimedRun & {
  readonly outcome: HeroRunOutcomeValue | null;
};

export const isRecentHeroRunCompletion = (
  run: {
    readonly outcome: HeroRunOutcomeValue | null;
    readonly endedAt: Date | string | null;
  },
  now: number,
): boolean =>
  run.endedAt !== null &&
  (run.outcome === HeroRunOutcome.EMPTY ||
    run.outcome === HeroRunOutcome.FOUND) &&
  now - new Date(run.endedAt).getTime() < HERO_RUN_REPEAT_MS;

export const isHeroRunIdle = (lastActivityAt: number, now: number): boolean =>
  now - lastActivityAt >= HERO_RUN_IDLE_MS;

export const isHeroRunActive = (run: TimedRun, now: number): boolean =>
  run.endedAt === null && !isHeroRunIdle(Date.parse(run.lastActivityAt), now);

export const settleHeroRun = <Run extends FinishedRun>(
  run: Run,
  now: number,
): Run =>
  run.endedAt === null && !isHeroRunActive(run, now)
    ? {
        ...run,
        endedAt: run.lastActivityAt,
        outcome: HeroRunOutcome.INTERRUPTED,
      }
    : run;

type RunProgress = {
  readonly maps: readonly { readonly visitedAt: string | null }[];
};

export const countVisitedMaps = (run: RunProgress): number =>
  run.maps.filter(({ visitedAt }) => visitedAt !== null).length;

type RunIdentity = {
  readonly id: number;
  readonly guildId: string;
  readonly world: string;
  readonly hero: { readonly key: string };
  readonly revision: number;
};

export const upsertNewestHeroRun = <Run extends RunIdentity>(
  runs: readonly Run[],
  next: Run,
): readonly Run[] => {
  const current = runs.find(
    (run) =>
      run.guildId === next.guildId &&
      run.world === next.world &&
      run.hero.key === next.hero.key,
  );

  if (!current) return [...runs, next];

  if (
    current.id > next.id ||
    (current.id === next.id && current.revision > next.revision)
  )
    return runs;

  return runs.map((run) => (run === current ? next : run));
};

export const isRunningHero = (
  run: TimedRun & {
    readonly members: readonly {
      readonly member: { readonly userId: string | null };
      readonly leftAt: string | null;
    }[];
  },
  userId: string | undefined,
  now: number,
): boolean =>
  userId !== undefined &&
  isHeroRunActive(run, now) &&
  run.members.some(
    ({ member, leftAt }) => leftAt === null && member.userId === userId,
  );

type RespawnTimer = { readonly updatedAt: string };

export type HeroRunState<Run extends FinishedRun> =
  | { readonly kind: "none" }
  | {
      readonly kind: "running" | "empty" | "interrupted" | "found" | "stale";
      readonly run: Run;
    };

export const getHeroRunState = <
  Run extends FinishedRun & { readonly startedAt: string },
>(
  run: Run | undefined,
  timer: RespawnTimer | undefined,
  now: number,
): HeroRunState<Run> => {
  if (
    !run ||
    run.outcome === HeroRunOutcome.KILLED ||
    (timer && Date.parse(run.startedAt) < Date.parse(timer.updatedAt))
  )
    return { kind: "none" };

  const settled = settleHeroRun(run, now);

  if (settled.endedAt === null) return { kind: "running", run: settled };

  if (settled.outcome === HeroRunOutcome.FOUND)
    return { kind: "found", run: settled };

  if (now - Date.parse(settled.endedAt) >= HERO_RUN_REPEAT_MS)
    return { kind: "stale", run: settled };

  return {
    kind: settled.outcome === HeroRunOutcome.EMPTY ? "empty" : "interrupted",
    run: settled,
  };
};

export const getActiveHeroRunners = <
  Member extends { readonly leftAt: string | null },
>(run: {
  readonly members: readonly Member[];
}): Member[] => {
  const present = run.members.filter(({ leftAt }) => leftAt === null);

  return present.length > 0 ? present : [...run.members];
};

export const getHeroRunVisits = <
  Member extends { readonly memberId: number },
>(run: {
  readonly members: readonly { readonly member: Member }[];
  readonly maps: readonly {
    readonly mapId: number;
    readonly name: string;
    readonly visitedAt: string | null;
    readonly visitedById: number | null;
  }[];
}) => {
  const members = new Map(
    run.members.map(({ member }) => [member.memberId, member]),
  );

  return run.maps
    .flatMap(({ mapId, name, visitedAt, visitedById }) =>
      visitedAt === null
        ? []
        : [
            {
              mapId,
              name,
              visitedAt,
              visitor:
                visitedById === null ? undefined : members.get(visitedById),
            },
          ],
    )
    .sort((a, b) => Date.parse(b.visitedAt) - Date.parse(a.visitedAt));
};

export const isHeroRunResumable = (
  run: Pick<FinishedRun, "outcome"> & RunProgress,
): boolean => {
  if (run.outcome !== HeroRunOutcome.INTERRUPTED) return false;
  const checked = countVisitedMaps(run);

  return checked > 0 && checked < run.maps.length;
};

export const isHeroRunOnBoard = (run: FinishedRun & RunProgress, now: number) =>
  run.endedAt === null ||
  Date.parse(run.endedAt) >= now - HERO_RUN_BOARD_MS ||
  isHeroRunResumable(run);

export const catalogSpots = (
  area: {
    readonly spawns: readonly {
      readonly name: string;
      readonly kind: string;
      readonly pos: readonly (readonly number[])[];
    }[];
  },
  heroName: string,
) =>
  area.spawns.find((spawn) => spawn.name === heroName && spawn.kind === "HERO")
    ?.pos;
