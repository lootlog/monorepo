import {
  getOwnAura,
  getGetOwnAuraQueryKey,
  useGetOwnAura,
} from "@lootlog/client/main";
import { readGameClientBootstrap } from "@/lib/game-client-bootstrap";

export const useOwnCharacterAura = ({
  refetchOnMount,
}: { refetchOnMount?: "always" } = {}) => {
  const queryKey = getGetOwnAuraQueryKey();

  return useGetOwnAura({
    query: {
      queryKey,
      queryFn: async ({ signal }) =>
        (await readGameClientBootstrap("characterAura", queryKey)) ??
        getOwnAura({ signal }),
      refetchOnWindowFocus: false,
      refetchOnMount,
      staleTime: Infinity,
    },
  });
};
