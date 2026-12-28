import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  getGetHeroSpotVisitsQueryKey,
  reportHeroSpotVisits,
  useGetWorldMap,
  type WorldMapSnapshotSpawnsItem,
} from "@lootlog/client/main";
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

const heroSpots = (spawns: readonly WorldMapSnapshotSpawnsItem[]) =>
  spawns.flatMap(({ name, kind, pos }) =>
    kind === "HERO"
      ? pos.flatMap(([x, y]) =>
          x === undefined || y === undefined ? [] : [{ heroName: name, x, y }],
        )
      : [],
  );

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
  const mapId = useGameStore((state) => state.game?.map.id);
  const ready = useNpcsStore((state) => state.status === "ready");

  const observed = useObservedWorldMap((state) =>
    state.map?.mapId === mapId ? state.map?.spawns : undefined,
  );

  const catalog = useGetWorldMap(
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
    : catalog.data?.find((area) => area.mapId === mapId)?.spawns;

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- observes movement in the game runtime only while the current map has hero spots
  useEffect(() => {
    if (!enabled || !guildId || !world || !mapId || !ready || !spawns) return;
    const spots = heroSpots(spawns);

    if (!spots.length) return;
    const inside = new Set<(typeof spots)[number]>();
    const lastSent = new Map<(typeof spots)[number], number>();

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

      const seen = spots.filter((spot) => {
        if (!isNpcInSight("HERO", spot, game.hero, game.map.visibility, 0)) {
          inside.delete(spot);

          return false;
        }

        return (
          !inside.has(spot) && now - (lastSent.get(spot) ?? 0) >= REVISIT_MS
        );
      });

      if (
        !seen.length ||
        isSignedOut() ||
        !getFreshCharacterCatchingGuildIds(
          game.hero.accountId,
          game.hero.characterId,
        )?.includes(guildId)
      )
        return;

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

    return useGameStore.subscribe(check);
  }, [enabled, guildId, world, mapId, ready, spawns, client]);

  return { spawns, enabled, world, mapId, guildId, ready };
};
