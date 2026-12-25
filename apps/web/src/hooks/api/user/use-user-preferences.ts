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

export const useUpdateUserPreferences = () => {
  const queryClient = useQueryClient();
  const queryKey = getGetUserPreferencesQueryKey();

  const mutation = useMutation({
    mutationKey: ["updateUserPreferences"],
    scope: { id: "user-preferences" },
    mutationFn: (payload: UpdateUserPreferencesDto) =>
      updateUserPreferences(payload),
    onMutate: async (payload) => {
      await queryClient.cancelQueries({ queryKey });

      const previousData =
        queryClient.getQueryData<UserPreferencesResponseDto>(queryKey);

      if (previousData) {
        queryClient.setQueryData<UserPreferencesResponseDto>(queryKey, {
          ...previousData,
          ...payload,
          chatAppearance: payload.chatAppearance
            ? {
                ...previousData.chatAppearance,
                ...payload.chatAppearance,
              }
            : previousData.chatAppearance,
          mutes: payload.mutes
            ? {
                players: payload.mutes.players ?? previousData.mutes.players,
                npcs: payload.mutes.npcs ?? previousData.mutes.npcs,
              }
            : previousData.mutes,
        });
      }

      return { previousData };
    },
    onError: (_error, _payload, context) => {
      if (context?.previousData) {
        queryClient.setQueryData(queryKey, context.previousData);
      }
    },
    onSuccess: (data) => {
      queryClient.setQueryData(queryKey, data);
    },
    onSettled: async (_data, _error, payload) => {
      void queryClient.invalidateQueries({ queryKey });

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
