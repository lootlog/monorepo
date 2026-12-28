import type { HeroRunResponseDto } from "@lootlog/client/main";
import {
  HERO_RUN_LATE_FIND_MS,
  isRunningHero,
  isHeroRunResumable,
  type HeroRunState,
} from "@lootlog/domain/hero-runs";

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
  const candidates = runs.filter((run) => run.guildId === selectedGuildId);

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

export const getContinuableRun = (state: HeroRunState<HeroRunResponseDto>) => {
  if (state.kind === "none") return undefined;

  return state.kind === "running" || isHeroRunResumable(state.run)
    ? state.run
    : undefined;
};
