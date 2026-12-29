import { useEffect, useEffectEvent } from "react";
import { useGameStore } from "@/store/game.store";
import { useNpcsStore } from "@/store/npcs.store";
import {
  NO_HERO_RUN_PROGRESS,
  useHeroRunProgressStore,
} from "../hero-run-progress.store";
import { dropSeenSpots, type SpawnSpot } from "../spot-check";

const RETRY_MS = 10_000;

export const useHeroRunMapCheck = ({
  runId,
  mapId,
  spots,
  onChecked,
}: {
  runId: number | undefined;
  mapId: number | undefined;
  spots: readonly SpawnSpot[] | undefined;
  onChecked: () => Promise<void>;
}) => {
  const report = useEffectEvent(() => onChecked());

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- follows the hero's steps in the game store to notice when every spawn spot was in sight
  useEffect(() => {
    if (runId === undefined || mapId === undefined || !spots?.length) return;

    let unseen = spots;
    let reportableFrom = 0;

    const check = () => {
      const { game } = useGameStore.getState();

      if (
        !game ||
        game.hero.stasis ||
        game.map.id !== mapId ||
        useNpcsStore.getState().status !== "ready"
      )
        return;

      const left = dropSeenSpots(unseen, game.hero, game.map.visibility);

      if (left !== unseen) {
        unseen = left;
        useHeroRunProgressStore.setState({ unseen });
      }

      if (unseen.length > 0 || Date.now() < reportableFrom) return;

      reportableFrom = Infinity;
      void report().catch(() => {
        reportableFrom = Date.now() + RETRY_MS;
      });
    };

    useHeroRunProgressStore.setState({ mapId, total: spots.length, unseen });
    check();
    const unsubscribeGame = useGameStore.subscribe(check);
    const unsubscribeNpcs = useNpcsStore.subscribe(check);

    return () => {
      unsubscribeGame();
      unsubscribeNpcs();
      useHeroRunProgressStore.setState(NO_HERO_RUN_PROGRESS);
    };
  }, [runId, mapId, spots]);
};
