import { reportSettingsSave } from "@/lib/settings-persistence/settings-save-status.store";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createOptimisticSettingsUpdate } from "@lootlog/client/optimistic-settings";
import {
  getGetUserPreferencesQueryKey,
  useGetUserPreferences,
  getUserPreferences,
  updateUserPreferences,
  type UpdateUserPreferencesDto,
  type UserPreferencesResponseDto,
} from "@lootlog/client/main";
import { readGameClientBootstrap } from "@/lib/game-client-bootstrap";

const applyOptimisticPreferences = createOptimisticSettingsUpdate<
  UserPreferencesResponseDto,
  UpdateUserPreferencesDto
>(
  getGetUserPreferencesQueryKey,
  (current, { mutes: _mutes, ...patch }) => ({
    ...current,
    ...patch,
    chatAppearance: patch.chatAppearance
      ? { ...current.chatAppearance, ...patch.chatAppearance }
      : current.chatAppearance,
  }),
  { key: (patch) => Object.keys(patch).sort().join(",") },
);

export const useUserPreferences = (enabled = true) => {
  const queryKey = getGetUserPreferencesQueryKey();

  return useGetUserPreferences({
    query: {
      queryKey,
      queryFn: async ({ signal }) =>
        (await readGameClientBootstrap("userPreferences", queryKey)) ??
        getUserPreferences({ signal }),
      enabled,
      staleTime: 60_000,
      refetchOnMount: false,
      refetchOnWindowFocus: false,
      retry: false,
    },
  });
};

export type UserPreferencesUpdater = (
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
    onMutate: (payload) => {
      reportSettingsSave.saving();

      return applyOptimisticPreferences(queryClient, payload);
    },
    onSettled: (saved, _error, _payload, finish) => {
      const result = finish?.(saved);

      if (!result) return;

      if (result.failed.length === 0) reportSettingsSave.saved();
      else
        reportSettingsSave.failed(() => {
          for (const patch of result.failed) mutation.mutate(patch);
        });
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
