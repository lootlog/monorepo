import { useGetWorldMap, type WorldMapSnapshot } from "@lootlog/client/main";

export const useHeroCatalog = (npcName: string | undefined) =>
  useGetWorldMap(
    { npcName },
    { query: { enabled: !!npcName, staleTime: 3_600_000, retry: false } },
  );

export const catalogSpots = (
  area: Pick<WorldMapSnapshot, "spawns">,
  heroName: string,
) =>
  area.spawns.find((spawn) => spawn.name === heroName && spawn.kind === "HERO")
    ?.pos;
