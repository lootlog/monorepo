import { getOwnAura, useGetOwnAura } from "@lootlog/client/main";
import { GameVersion } from "@lootlog/schema/game-version";
import { readGameClientBootstrap } from "@/lib/game-client-bootstrap";
import { AURA_CATALOG, queryKeys } from "@/lib/query-keys";
import { useGameStore } from "@/store/game.store";
import { ownAuraOf } from "../character-aura-targets";

export const useOwnCharacterAura = ({
  refetchOnMount,
}: { refetchOnMount?: "always" } = {}) => {
  const queryKey = queryKeys.ownAura();

  const { data: own } = useGetOwnAura(AURA_CATALOG, {
    query: {
      queryKey,
      queryFn: async ({ signal }) =>
        (await readGameClientBootstrap("characterAura", queryKey)) ??
        getOwnAura(AURA_CATALOG, { signal }),
      refetchOnWindowFocus: false,
      refetchOnMount,
      staleTime: Infinity,
    },
  });

  const accountId = useGameStore((state) => state.game?.hero.accountId);
  const characterId = useGameStore((state) => state.game?.hero.characterId);

  const gameVersion =
    useGameStore((state) => state.game?.gameVersion) ?? GameVersion.PL;

  const hero =
    accountId && characterId
      ? { accountId, characterId, gameVersion }
      : undefined;

  return { own, hero, heroAura: ownAuraOf(own, hero) };
};
