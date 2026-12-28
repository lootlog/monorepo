import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { HeroRunResponseDto } from "@lootlog/client/main";
import {
  getHeroSightingKey,
  isSightedHeroTimer,
} from "@lootlog/domain/hero-sightings";
import { getHeroRunState, HERO_RUN_REPEAT_MS } from "@lootlog/domain/hero-runs";
import { getFreshCharacterCatchingGuildIds } from "@/hooks/api/use-lootlog-characters-config";
import { useLoadedTimers } from "@/hooks/api/use-timers";
import { isSignedOut } from "@/lib/auth-client";
import { useGameStore } from "@/store/game.store";
import { useNpcsStore } from "@/store/npcs.store";
import { getContinuableRun } from "../hero-run-maps";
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

const searchMap = (
  runs: readonly HeroRunResponseDto[],
  timers: ReturnType<typeof useLoadedTimers>,
  {
    guildId,
    world,
    mapId,
    key,
    now,
  }: {
    guildId: string;
    world: string;
    mapId: number;
    key: string;
    now: number;
  },
) => {
  const timer = timers?.find(
    (item) =>
      !item.deletedAt &&
      isSightedHeroTimer(item, { guildId, world, hero: { key } }),
  );

  const run = runs.find(
    (item) =>
      item.guildId === guildId && item.world === world && item.hero.key === key,
  );

  const state = getHeroRunState(run, timer, now);

  const continuing = getContinuableRun(state);

  const mode = !continuing
    ? "start"
    : continuing.maps.some(
          (map) => map.mapId === mapId && map.visitedAt === null,
        )
      ? "continue"
      : "skip";

  return { timer, state, mode } as const;
};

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
  const remaining = useRef(new Map<string, readonly SpawnSpot[]>());
  const sending = useRef(false);
  const [markers, setMarkers] = useState<readonly SpawnSpot[]>([]);
  const watching = enabled && loaded && !active && heroes.length > 0;
  useHeroRunSpotMarkers(watching && ready ? mapId : undefined, markers);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- discard movement evidence when the game tracking scope changes
  useEffect(() => {
    first.current.clear();
  }, [guildId, world, watching]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- keep the current map's observed spots across changes to other hero picks
  useEffect(() => {
    remaining.current.clear();
  }, [guildId, world, watching, mapId, spawns, ready]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- forget only the evidence for heroes removed from tracking
  useEffect(() => {
    const picked = new Set(heroes.map(({ key }) => key));

    for (const observations of [first.current, remaining.current])
      for (const key of observations.keys())
        if (!picked.has(key)) observations.delete(key);
  }, [heroes]);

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

    const now = Date.now();

    const { timer, state, mode } = searchMap(runs, timers, {
      guildId,
      world,
      mapId,
      key,
      now,
    });

    if (mode === "skip" || (timer && Date.parse(timer.minSpawnTime) > now))
      return;
    const mapIds = [mapId];

    if (mode === "start") {
      if (
        state.kind !== "none" &&
        state.run.endedAt &&
        now - Date.parse(state.run.endedAt) < HERO_RUN_REPEAT_MS
      )
        return;

      const previous = first.current.get(key);

      if (!matchesFirstMap(previous, mapId, now, timer?.updatedAt)) {
        first.current.set(key, { mapId, at: now });

        return;
      }

      mapIds.unshift(previous.mapId);
    }

    sending.current = true;
    first.current.clear();
    void start(guildId, world, heroName, {
      accountId,
      characterId,
      mapIds,
    })
      .catch(() => undefined)
      .finally(() => {
        sending.current = false;
      });
  });

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- observe the character moving past the selected heroes' spawn points on this map
  useEffect(() => {
    if (!watching || !guildId || !world || !mapId || !spawns || !ready) return;
    const pending = new Map<string, readonly SpawnSpot[]>();

    const progress = remaining.current;

    for (const { kind, name, pos } of spawns) {
      if (kind !== "HERO") continue;
      const key = getHeroSightingKey(name);
      const unseen = progress.get(key) ?? pos;

      if (
        unseen.length &&
        heroes.some((hero) => hero.key === key) &&
        searchMap(runs, timers, { guildId, world, mapId, key, now: Date.now() })
          .mode !== "skip"
      )
        pending.set(name, unseen);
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
        progress.set(getHeroSightingKey(name), left);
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
  }, [watching, mapId, world, spawns, ready, heroes, guildId, runs, timers]);
}
