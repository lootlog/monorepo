import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { HeroRunResponseDto } from "@lootlog/client/main";
import {
  getHeroSightingKey,
  isSightedHeroTimer,
} from "@lootlog/domain/hero-sightings";
import { HERO_RUN_REPEAT_MS } from "@lootlog/domain/hero-runs";
import { getFreshCharacterCatchingGuildIds } from "@/hooks/api/use-lootlog-characters-config";
import { useLoadedTimers } from "@/hooks/api/use-timers";
import { isSignedOut } from "@/lib/auth-client";
import { useGameStore } from "@/store/game.store";
import { useNpcsStore } from "@/store/npcs.store";
import { useHeroRunsStore } from "../hero-runs.store";
import { dropSeenSpots, type SpawnSpot } from "../spot-check";
import { useHeroRunActions } from "./use-hero-run-actions";
import { useHeroRunSpotMarkers } from "./use-hero-run-spot-markers";
import type { usePassiveHeroSpots } from "./use-passive-hero-spots";

const WINDOW_MS = 5 * 60_000;

type Observation = { mapId: number; at: number };

const matchesFirstMap = (
  previous: Observation | undefined,
  mapId: number,
  now: number,
  resetAt?: string,
): previous is Observation =>
  !!previous &&
  previous.mapId !== mapId &&
  now - previous.at <= WINDOW_MS &&
  (!resetAt || previous.at >= Date.parse(resetAt));

type Nearby = ReturnType<typeof usePassiveHeroSpots>;

export function useAutomaticHeroSearch(
  { guildId, world, mapId, enabled, ready, spawns }: Nearby,
  runs: readonly HeroRunResponseDto[],
  active: boolean,
  loaded: boolean,
) {
  const heroes = useHeroRunsStore((state) => state.heroes);
  const timers = useLoadedTimers(world ?? "");
  const { start } = useHeroRunActions();
  const first = useRef(new Map<string, Observation>());
  const sending = useRef(false);
  const [markers, setMarkers] = useState<readonly SpawnSpot[]>([]);
  const watching = enabled && loaded && !active && heroes.length > 0;
  useHeroRunSpotMarkers(watching && ready ? mapId : undefined, markers);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- discard movement evidence when the game tracking scope changes
  useEffect(() => {
    first.current.clear();
  }, [guildId, world, heroes, watching]);

  const complete = useEffectEvent((heroName: string) => {
    const game = useGameStore.getState().game;

    if (
      !game ||
      !guildId ||
      !world ||
      !mapId ||
      !watching ||
      sending.current ||
      isSignedOut()
    )
      return;
    const { accountId, characterId } = game.hero;

    if (
      !getFreshCharacterCatchingGuildIds(accountId, characterId)?.includes(
        guildId,
      )
    )
      return;
    const key = getHeroSightingKey(heroName);

    const timer = timers?.find(
      (item) =>
        !item.deletedAt &&
        isSightedHeroTimer(item, { guildId, world, hero: { key } }),
    );

    const now = Date.now();

    if (timer && Date.parse(timer.minSpawnTime) > now) return;

    const run = runs.find(
      (item) =>
        item.guildId === guildId &&
        item.world === world &&
        item.hero.key === key,
    );

    if (
      run?.endedAt &&
      run.outcome !== "INTERRUPTED" &&
      now - Date.parse(run.endedAt) < HERO_RUN_REPEAT_MS
    )
      return;
    const previous = first.current.get(key);

    if (!matchesFirstMap(previous, mapId, now, timer?.updatedAt)) {
      first.current.set(key, { mapId, at: now });

      return;
    }

    sending.current = true;
    first.current.clear();
    void start(guildId, world, heroName, {
      accountId,
      characterId,
      mapIds: [previous.mapId, mapId],
    })
      .catch(() => undefined)
      .finally(() => {
        sending.current = false;
      });
  });

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- observe the character moving past the selected heroes' spawn points on this map
  useEffect(() => {
    if (!watching || !mapId || !spawns || !ready) return;
    const pending = new Map<string, readonly SpawnSpot[]>();

    for (const { kind, name, pos } of spawns) {
      if (
        kind === "HERO" &&
        pos.length &&
        heroes.some((hero) => hero.key === getHeroSightingKey(name))
      )
        pending.set(name, pos);
    }

    if (!pending.size) return;

    let changed = true;

    const check = () => {
      if (!pending.size) return;
      const game = useGameStore.getState().game;

      if (
        !game ||
        game.hero.stasis ||
        game.world !== world ||
        game.map.id !== mapId ||
        useNpcsStore.getState().status !== "ready"
      )
        return;

      for (const [name, spots] of pending) {
        const left = dropSeenSpots(spots, game.hero, game.map.visibility);

        if (left === spots) continue;
        changed = true;

        if (left.length) pending.set(name, left);
        else {
          pending.delete(name);
          complete(name);
        }
      }

      if (changed) {
        changed = false;
        setMarkers([...pending.values()].flat());
      }
    };

    check();
    const unsubscribe = useGameStore.subscribe(check);

    return () => {
      unsubscribe();
      setMarkers([]);
    };
  }, [watching, mapId, world, spawns, ready, heroes, guildId]);
}
