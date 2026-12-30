import { createOptimisticSettingsUpdate } from "@lootlog/client/optimistic-settings";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getGetUserPreferencesQueryKey,
  getGetInteractiveThemeQueryKey,
  useGetUserPreferences,
  updateUserPreferences,
  type UpdateUserPreferencesDto,
  type UserPreferencesResponseDto,
} from "@lootlog/client/main";

export const useUserPreferences = () =>
  useGetUserPreferences({
    query: {
      refetchOnWindowFocus: true,
      retry: false,
      staleTime: 60_000,
    },
  });

type UserPreferencesUpdater = (
  current: UserPreferencesResponseDto | undefined,
) => UpdateUserPreferencesDto;

const applyOptimisticPreferences = createOptimisticSettingsUpdate<
  UserPreferencesResponseDto,
  UpdateUserPreferencesDto
>(getGetUserPreferencesQueryKey, (current, patch) => ({
  ...current,
  ...patch,
  chatAppearance: patch.chatAppearance
    ? { ...current.chatAppearance, ...patch.chatAppearance }
    : current.chatAppearance,
  mutes: patch.mutes
    ? {
        players: patch.mutes.players ?? current.mutes.players,
        npcs: patch.mutes.npcs ?? current.mutes.npcs,
      }
    : current.mutes,
}));

export const useUpdateUserPreferences = () => {
  const queryClient = useQueryClient();
  const queryKey = getGetUserPreferencesQueryKey();

  const mutation = useMutation({
    mutationKey: ["updateUserPreferences"],
    scope: { id: "user-preferences" },
    mutationFn: (payload: UpdateUserPreferencesDto) =>
      updateUserPreferences(payload),
    onMutate: (payload) => applyOptimisticPreferences(queryClient, payload),
    onSettled: async (data, _error, payload, finish) => {
      if (finish?.(data)) void queryClient.invalidateQueries({ queryKey });

      if (payload.theme !== undefined) {
        await queryClient.invalidateQueries({
          queryKey: getGetInteractiveThemeQueryKey(),
        });
      }
    },
  });

  const mutateFromCurrent = (
    updater: UserPreferencesUpdater,
    options?: Parameters<typeof mutation.mutate>[1],
  ) =>
    mutation.mutate(
      updater(queryClient.getQueryData<UserPreferencesResponseDto>(queryKey)),
      options,
    );

  return { ...mutation, mutateFromCurrent };
};
