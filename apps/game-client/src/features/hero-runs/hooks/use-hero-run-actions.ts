import { useMutation, useQueryClient } from "@tanstack/react-query";
import type {
  HeroRunResponseDto,
  StartHeroRunDtoDetection,
} from "@lootlog/client/main";
import { getApiErrorStringField } from "@lootlog/client/transport";
import {
  finishHeroRun,
  startHeroRun,
  visitHeroRunMap,
} from "@/api/hero-runs.api";
import { upsertHeroRun } from "@/hooks/api/hero-runs-cache";
import { getFixedT } from "@/i18n/translation";
import { showRuntimeMessage } from "@/lib/margonem-runtime/adapters/legacy-ui-runtime-adapter";
import { queryKeys } from "@/lib/query-keys";

const t = getFixedT("heroRuns");

export const useHeroRunActions = () => {
  const queryClient = useQueryClient();

  const { mutate, mutateAsync, isPending } = useMutation({
    mutationFn: (request: () => Promise<HeroRunResponseDto>) => request(),
    onSuccess: (run) => upsertHeroRun(queryClient, run),
    onError: () =>
      void queryClient.invalidateQueries({ queryKey: queryKeys.allHeroRuns() }),
  });

  const showFailure = (error: Error) =>
    showRuntimeMessage(
      t(
        getApiErrorStringField(error, "code") === "HERO_RUN_MAPS_UNKNOWN"
          ? "messages.mapsUnknown"
          : "messages.failed",
      ),
    );

  return {
    isPending,
    start: (
      guildId: string,
      world: string,
      heroName: string,
      detection?: StartHeroRunDtoDetection,
    ) =>
      mutateAsync(
        () =>
          startHeroRun(guildId, {
            world,
            heroName,
            ...(detection && { detection }),
          }),
        {
          onError: showFailure,
        },
      ).catch(() => undefined),
    leave: (run: HeroRunResponseDto) =>
      mutate(() => finishHeroRun(run, "INTERRUPTED"), { onError: showFailure }),
    checkMap: (run: HeroRunResponseDto, mapId: number) =>
      mutate(() => visitHeroRunMap(run, mapId), { onError: showFailure }),
    reportCheckedMap: (run: HeroRunResponseDto, mapId: number) =>
      mutateAsync(() => visitHeroRunMap(run, mapId)),
    reportFound: (run: HeroRunResponseDto) =>
      mutateAsync(() => finishHeroRun(run, "FOUND")),
  };
};
