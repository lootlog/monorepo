import { useGetUserLimits } from "@lootlog/client/main";

export const useUserLimits = () =>
  useGetUserLimits({ query: { staleTime: 60_000 } });
