import type { EventTimer } from "@/lib/api/event-types";

interface FindEventHeroTimerOptions {
  heroNpcId?: number | null;
  heroId?: string;
  includeReviewOnly?: boolean;
  heroName?: string | null;
}

export const findEventHeroTimer = (
  items: EventTimer[] | undefined,
  { heroNpcId, heroName, heroId, includeReviewOnly }: FindEventHeroTimerOptions,
) => {
  const eligible = includeReviewOnly
    ? items
    : items?.filter((timer) => !timer.reviewOnly);

  if (heroId) {
    const direct = eligible?.find((timer) => timer.heroId === heroId);

    if (direct) return direct;
  }

  const timers = heroId ? eligible?.filter((timer) => !timer.heroId) : eligible;

  if (!timers || timers.length === 0) {
    return undefined;
  }

  if (heroNpcId !== null && heroNpcId !== undefined && heroName) {
    const exactMatch = timers.find(
      (timer) => timer.npcId === heroNpcId && timer.npc?.name === heroName,
    );

    if (exactMatch) {
      return exactMatch;
    }
  }

  if (heroName) {
    const byName = timers.find((timer) => timer.npc?.name === heroName);

    if (byName) {
      return byName;
    }
  }

  if (heroNpcId !== null && heroNpcId !== undefined) {
    return timers.find((timer) => timer.npcId === heroNpcId);
  }

  return undefined;
};
