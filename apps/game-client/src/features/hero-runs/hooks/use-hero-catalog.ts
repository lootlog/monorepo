import { useGetWorldMap } from "@lootlog/client/main";

export const useHeroCatalog = (npcName: string | undefined) =>
  useGetWorldMap(
    { npcName },
    { query: { enabled: !!npcName, staleTime: 3_600_000, retry: false } },
  );
