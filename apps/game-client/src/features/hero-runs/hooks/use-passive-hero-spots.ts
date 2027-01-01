import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  getGetHeroSpotVisitsQueryKey,
  getGetWorldMapQueryKey,
  reportHeroSpotVisits,
  useGetWorldMap,
  type WorldMapSnapshot,
  type WorldMapSnapshotSpawnsItem,
} from "@lootlog/client/main";
import { catalogSpots } from "@lootlog/domain/hero-runs";
import { Capability } from "@lootlog/schema/permissions";
import { useGuildsAllowing } from "@/hooks/api/use-guilds-allowing";
import {
  getFreshCharacterCatchingGuildIds,
  useCurrentCharacterCatchingGuildIds,
} from "@/hooks/api/use-lootlog-characters-config";
import { useSelectedLootlogGuildId } from "@/hooks/use-selected-lootlog-guild";
import { isSignedOut } from "@/lib/auth-client";
import { useObservedWorldMap } from "@/processors/world-map-processor";
import { useGameStore } from "@/store/game.store";
import { useNpcsStore } from "@/store/npcs.store";
import { isNpcInSight } from "@/utils/game/hero-sight";

const MAX_BATCH = 64;

const REVISIT_MS = 30_000;

const CATALOG_RETRY_MS = [2_000, 8_000, 20_000];

const heroSpots = (spawns: readonly WorldMapSnapshotSpawnsItem[]) =>
  spawns.flatMap(({ name, kind, pos }) =>
    kind === "HERO"
      ? pos.flatMap(([x, y]) =>
          x === undefined || y === undefined ? [] : [{ heroName: name, x, y }],
        )
      : [],
  );

type HeroSpot = ReturnType<typeof heroSpots>[number];

function trackConfirmedSpots(
  spots: HeroSpot[],
  mapId: number,
  initial: WorldMapSnapshot[] | undefined,
  read: () => Promise<{ data: WorldMapSnapshot[] | undefined }>,
) {
  function confirmedSpots(maps: WorldMapSnapshot[] | undefined) {
    const area = maps?.find((item) => item.mapId === mapId);

    return new Set(
      spots.filter(
        ({ heroName, x, y }) =>
          area &&
          catalogSpots(area, heroName)?.some(
            ([px, py]) => px === x && py === y,
          ),
      ),
    );
  }

  let confirmed = confirmedSpots(initial);
  let active = true;
  let nextRead = 0;
  let attempt = 0;
  let retry: ReturnType<typeof setTimeout> | undefined;

  return {
    has: (spot: HeroSpot) => confirmed.has(spot),
    canRefresh: (now: number) => now >= nextRead,
    refresh(check: () => void) {
      nextRead = Infinity;
      clearTimeout(retry);

      void read().then(({ data }) => {
        if (!active) return;

        confirmed = confirmedSpots(data);
        const delay = CATALOG_RETRY_MS[attempt];
        attempt += 1;
        nextRead = Date.now() + (delay ?? REVISIT_MS);

        if (delay !== undefined && confirmed.size < spots.length)
          retry = setTimeout(check, delay);

        check();
      });
    },
    dispose() {
      active = false;
      clearTimeout(retry);
    },
  };
}

export const usePassiveHeroSpots = () => {
  const client = useQueryClient();
  const guildId = useSelectedLootlogGuildId();
  const targets = useCurrentCharacterCatchingGuildIds();
  const eligible = guildId && targets?.includes(guildId) ? [guildId] : [];

  const { allowed } = useGuildsAllowing(eligible, [
    Capability.LOOTLOG_HERO_SIGHTINGS_WRITE,
  ]);

  const enabled = !!guildId && allowed.has(guildId);
  const world = useGameStore((state) => state.game?.world);

  const mapId = useGameStore((state) =>
    enabled ? state.game?.map.id : undefined,
  );

  const ready = useNpcsStore((state) => enabled && state.status === "ready");

  const observed = useObservedWorldMap((state) =>
    state.map?.mapId === mapId ? state.map?.spawns : undefined,
  );

  const { data, refetch } = useGetWorldMap(
    { ids: String(mapId) },
    {
      query: {
        enabled: enabled && ready && !!mapId && !observed?.length,
        staleTime: 3_600_000,
        refetchOnWindowFocus: false,
        retry: false,
      },
    },
  );

  const spawns = observed?.length
    ? observed
    : data?.find((area) => area.mapId === mapId)?.spawns;

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- observes movement in the game runtime only while the current map has hero spots
  useEffect(() => {
    if (!enabled || !guildId || !world || !mapId || !ready || !spawns) return;
    const spots = heroSpots(spawns);

    if (!spots.length) return;
    const inside = new Set<HeroSpot>();
    const lastSent = new Map<HeroSpot, number>();

    const catalog = observed?.length
      ? trackConfirmedSpots(
          spots,
          mapId,
          client.getQueryData(getGetWorldMapQueryKey({ ids: String(mapId) })),
          () => refetch({ cancelRefetch: false }),
        )
      : undefined;

    const check = () => {
      const { game } = useGameStore.getState();

      if (
        !game ||
        game.world !== world ||
        game.map.id !== mapId ||
        game.hero.stasis ||
        useNpcsStore.getState().status !== "ready"
      )
        return;
      const now = Date.now();

      let missing = false;

      const seen = spots.filter((spot) => {
        if (!isNpcInSight("HERO", spot, game.hero, game.map.visibility, 0)) {
          inside.delete(spot);

          return false;
        }

        if (inside.has(spot) || now - (lastSent.get(spot) ?? 0) < REVISIT_MS)
          return false;

        if (!catalog || catalog.has(spot)) return true;
        missing = true;

        return false;
      });

      const pendingCatalog =
        missing && catalog?.canRefresh(now) ? catalog : undefined;

      if (
        (!seen.length && !pendingCatalog) ||
        isSignedOut() ||
        !getFreshCharacterCatchingGuildIds(
          game.hero.accountId,
          game.hero.characterId,
        )?.includes(guildId)
      )
        return;

      pendingCatalog?.refresh(check);

      for (let i = 0; i < seen.length; i += MAX_BATCH) {
        const batch = seen.slice(i, i + MAX_BATCH);

        for (const spot of batch) {
          inside.add(spot);
          lastSent.set(spot, now);
        }

        void reportHeroSpotVisits(
          { guildId },
          {
            world,
            mapId,
            accountId: game.hero.accountId,
            characterId: game.hero.characterId,
            spots: batch,
          },
        )
          .then(() => {
            for (const heroName of new Set(batch.map((spot) => spot.heroName)))
              void client.invalidateQueries({
                queryKey: getGetHeroSpotVisitsQueryKey(
                  { guildId },
                  { world, heroName },
                ),
              });
          })
          .catch(() => {
            for (const spot of batch) inside.delete(spot);
          });
      }
    };

    check();

    const unsubscribe = useGameStore.subscribe(check);

    return () => {
      catalog?.dispose();
      unsubscribe();
    };
  }, [
    enabled,
    guildId,
    world,
    mapId,
    ready,
    spawns,
    observed,
    client,
    refetch,
  ]);

  return { spawns, enabled, world, mapId, guildId, ready };
};
