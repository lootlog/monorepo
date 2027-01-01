import { reportUserPreferencesSave } from "@/lib/settings-persistence/settings-save-status.store";
import { useMutation, useQueryClient, type Query } from "@tanstack/react-query";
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
  (
    current,
    { mutes: _mutes, previousHiddenGuildIds: _previous, ...patch },
  ) => ({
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

const unsavedVisibility = new WeakMap<Query, UpdateUserPreferencesDto>();

const includeFailedVisibility = (
  patch: UpdateUserPreferencesDto,
  failed: UpdateUserPreferencesDto | undefined,
) => {
  if (
    !failed?.previousHiddenGuildIds ||
    !patch.previousHiddenGuildIds ||
    !patch.hiddenGuildIds
  )
    return patch;

  const previous = new Set(failed.previousHiddenGuildIds);
  const before = new Set(patch.previousHiddenGuildIds);
  const after = new Set(patch.hiddenGuildIds);

  for (const id of after) if (!before.has(id)) previous.delete(id);

  for (const id of before) if (!after.has(id)) previous.add(id);

  return { ...patch, previousHiddenGuildIds: [...previous] };
};

export const useUpdateUserPreferences = () => {
  const queryClient = useQueryClient();
  const queryKey = getGetUserPreferencesQueryKey();
  const getQuery = () => queryClient.getQueryCache().find({ queryKey });

  const mutation = useMutation({
    mutationKey: ["updateUserPreferences"],
    scope: { id: "user-preferences" },
    mutationFn: async (payload: UpdateUserPreferencesDto) => {
      const query = getQuery();

      if (!query || !payload.previousHiddenGuildIds)
        return updateUserPreferences(payload);

      const patch = includeFailedVisibility(
        payload,
        unsavedVisibility.get(query),
      );

      unsavedVisibility.set(query, patch);
      const saved = await updateUserPreferences(patch);
      unsavedVisibility.delete(query);

      return saved;
    },
    onMutate: (payload) => {
      reportUserPreferencesSave.saving();

      return applyOptimisticPreferences(queryClient, payload);
    },
    onSettled: (saved, _error, _payload, finish) => {
      const result = finish?.(saved);

      if (!result) return;

      const query = getQuery();
      const visibility = query && unsavedVisibility.get(query);

      if (query) unsavedVisibility.delete(query);

      if (result.failed.length === 0) reportUserPreferencesSave.saved();
      else
        reportUserPreferencesSave.failed(() => {
          for (const patch of result.failed) {
            mutation.mutate(
              patch.previousHiddenGuildIds && visibility ? visibility : patch,
            );
          }
        });
    },
  });

  const mutateFromCurrent = (
    updater: UserPreferencesUpdater,
    options?: Parameters<typeof mutation.mutate>[1],
  ) => {
    const current =
      queryClient.getQueryData<UserPreferencesResponseDto>(queryKey);

    const patch = updater(current);

    mutation.mutate(
      patch.hiddenGuildIds
        ? { ...patch, previousHiddenGuildIds: current?.hiddenGuildIds ?? [] }
        : patch,
      options,
    );
  };

  return { ...mutation, mutateFromCurrent };
};
