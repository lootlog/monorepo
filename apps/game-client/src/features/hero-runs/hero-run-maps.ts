import type { HeroRunResponseDto } from "@lootlog/client/main";
import {
  HERO_RUN_LATE_FIND_MS,
  isRunningHero,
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
