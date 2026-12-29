import { useGetUserFeatures } from "@lootlog/client/main";
import type { PlatformFeature } from "@lootlog/schema/platform-features";

const FEATURES_STALE_MS = 5 * 60_000;

export const useUserFeature = (feature: PlatformFeature) => {
  const query = useGetUserFeatures({
    query: { staleTime: FEATURES_STALE_MS, refetchOnWindowFocus: "always" },
  });

  if (query.data !== undefined) return query.data.features.includes(feature);

  return query.isError ? false : undefined;
};
