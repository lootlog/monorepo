import type { QueryClient } from "@tanstack/react-query";
import type { HeroRunResponseDto } from "@lootlog/client/main";
import { upsertNewestHeroRun } from "@lootlog/domain/hero-runs";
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
