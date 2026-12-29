import type { QueryClient } from "@tanstack/react-query";
import type { HeroRunResponseDto } from "@lootlog/client/main";
import { getNpcTypeRoutingTier } from "@lootlog/schema/npc-routing";
import { isSightedHeroTimer } from "@lootlog/domain/hero-sightings";
import type { Timer } from "@/api/timers.api";
import {
  getHeroRunState,
  upsertNewestHeroRun,
} from "@lootlog/domain/hero-runs";
import { queryKeys } from "@/lib/query-keys";
import { upsertQueryRows } from "@/lib/upsert-query-rows";

export const upsertHeroRun = (
  queryClient: QueryClient,
  run: HeroRunResponseDto,
): void =>
  upsertQueryRows<HeroRunResponseDto>(
    queryClient,
    queryKeys.heroRuns(run.world),
    (current) => upsertNewestHeroRun(current, run),
  );

export const removeSupersededHeroRun = (
  queryClient: QueryClient,
  timer: Timer,
) => {
  if (timer.deletedAt || getNpcTypeRoutingTier(timer.npc.type) !== "heroes")
    return;
  const key = queryKeys.heroRuns(timer.world);

  const run = queryClient
    .getQueryData<readonly HeroRunResponseDto[]>(key)
    ?.find((candidate) => isSightedHeroTimer(timer, candidate));

  if (!run || getHeroRunState(run, timer, Date.now()).kind !== "none") return;

  upsertQueryRows<HeroRunResponseDto>(queryClient, key, (runs) =>
    runs.filter(({ id }) => id !== run.id),
  );
};
