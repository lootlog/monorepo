import { useEffect, useEffectEvent } from "react";
import type { HeroRunResponseDto } from "@lootlog/client/main";
import type { Timer } from "@/api/timers.api";
import { isHeroRunActive } from "@lootlog/domain/hero-runs";
import { useSession } from "@/hooks/auth/use-session";
import { useNow } from "@/hooks/ui/use-now";
import { useSelectedLootlogGuildId } from "@/hooks/use-selected-lootlog-guild";
import { useGameStore } from "@/store/game.store";
import { useNpcsStore } from "@/store/npcs.store";
import { findTrackedHeroRun } from "../hero-run-maps";
import { useHeroRunActions } from "./use-hero-run-actions";
import { useHeroRunMapCheck } from "./use-hero-run-map-check";
import { useHeroRunProgressStore } from "../hero-run-progress.store";
import { useHeroRunSpotMarkers } from "./use-hero-run-spot-markers";
import { useHeroRunSpots } from "./use-hero-run-spots";

export const useHeroRunTracker = (
  runs: readonly HeroRunResponseDto[],
  timers: readonly Timer[],
) => {
  const userId = useSession().data?.user.id;
  const selectedGuildId = useSelectedLootlogGuildId();
  const now = useNow(15_000, runs.length > 0);
  const { reportCheckedMap, reportFound } = useHeroRunActions();

  const run = findTrackedHeroRun(runs, {
    userId,
    selectedGuildId,
    timers,
    now,
  });

  const mapId = useGameStore((state) => (run ? state.game?.map.id : undefined));

  const checking =
    run &&
    isHeroRunActive(run, now) &&
    run.maps.some((map) => map.mapId === mapId && map.visitedAt === null)
      ? run
      : undefined;

  const spots = useHeroRunSpots(checking, mapId);

  useHeroRunMapCheck({
    runId: checking?.id,
    mapId,
    spots,
    onChecked: async () => {
      if (checking && mapId !== undefined)
        await reportCheckedMap(checking, mapId);
    },
  });
  const progress = useHeroRunProgressStore();
  useHeroRunSpotMarkers(progress.mapId, progress.unseen);

  const heroInSight = useNpcsStore(
    ({ npcsById }) =>
      run !== undefined &&
      Object.keys(npcsById).some((id) => {
        const npc = npcsById[Number(id)];

        return npc?.name === run.hero.name && npc.level === run.hero.lvl;
      }),
  );

  const announceFind = useEffectEvent(() => {
    if (run) void reportFound(run).catch(() => undefined);
  });

  const trackedId = run?.id;

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- tells the Organization that the hero has just appeared in the game
  useEffect(() => {
    if (heroInSight && trackedId !== undefined) announceFind();
  }, [heroInSight, trackedId]);

  return !!run && isHeroRunActive(run, now);
};
