import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getGetThemesQueryKey,
  getGetUserPreferencesQueryKey,
  createTheme,
  deleteTheme,
  shareTheme,
  unshareTheme,
  updateTheme,
  useGetThemes,
  type CreateUserThemeDto,
  type UpdateUserThemeDto,
  type UserThemeResponseDto,
} from "@lootlog/client/main";

export const useUserThemes = ({ enabled = true } = {}) =>
  useGetThemes({
    query: {
      enabled,
      staleTime: 60_000,
    },
  });

const useThemeListWrite = <Variables>(
  write: (variables: Variables) => Promise<UserThemeResponseDto>,
) => {
  const queryClient = useQueryClient();
  const queryKey = getGetThemesQueryKey();

  return useMutation({
    mutationFn: write,
    onSuccess: (theme) => {
      queryClient.setQueryData<UserThemeResponseDto[]>(queryKey, (themes) =>
        themes?.some(({ id }) => id === theme.id)
          ? themes.map((current) => (current.id === theme.id ? theme : current))
          : [...(themes ?? []), theme],
      );
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });
};

export const useCreateUserTheme = () =>
  useThemeListWrite((payload: CreateUserThemeDto) => createTheme(payload));

export const useUpdateUserTheme = () =>
  useThemeListWrite(
    ({ themeId, payload }: { themeId: string; payload: UpdateUserThemeDto }) =>
      updateTheme({ themeId }, payload),
  );

export const useShareUserTheme = () =>
  useThemeListWrite((themeId: string) => shareTheme({ themeId }));

export const useUnshareUserTheme = () =>
  useThemeListWrite((themeId: string) => unshareTheme({ themeId }));

export const useDeleteUserTheme = () => {
  const queryClient = useQueryClient();
  const queryKey = getGetThemesQueryKey();

  return useMutation({
    mutationFn: (themeId: string) => deleteTheme({ themeId }),
    onSuccess: (_response, themeId) => {
      queryClient.setQueryData<UserThemeResponseDto[]>(queryKey, (themes) =>
        themes?.filter(({ id }) => id !== themeId),
      );
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey }),
        queryClient.invalidateQueries({
          queryKey: getGetUserPreferencesQueryKey(),
        }),
      ]),
  });
};
