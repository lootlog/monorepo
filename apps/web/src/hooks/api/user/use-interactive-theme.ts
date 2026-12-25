import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getGetInteractiveThemeQueryKey,
  updateInteractiveTheme,
  type UpdateInteractiveThemeDto,
  useGetInteractiveTheme,
} from "@lootlog/client/main";
import type { SessionData } from "@/hooks/auth/use-session";
import type { SakuraSettings } from "@lootlog/schema/interactive-theme";
import { toast } from "@lootlog/ui/lib/toast";
import { useTranslation } from "react-i18next";

export const useInteractiveTheme = (
  session: SessionData | null | undefined,
  inGallery: boolean,
) => {
  const { t } = useTranslation();
  const client = useQueryClient();
  const userId = session?.user.id;

  const queryKey = [
    ...getGetInteractiveThemeQueryKey(),
    userId,
    session?.session.id,
  ];

  const access = useGetInteractiveTheme({
    query: {
      queryKey,
      enabled: !!session,
      gcTime: 0,
      placeholderData: undefined,
      retry: false,
      refetchOnMount: "always",
      refetchOnWindowFocus: "always",
      refetchOnReconnect: "always",
      staleTime: 90_000,
      refetchInterval: ({ state }) =>
        state.data?.interactiveTheme || inGallery ? 60_000 : false,
    },
  });

  const mutation = useMutation({
    scope: { id: "user-preferences" },
    mutationFn: (payload: UpdateInteractiveThemeDto) =>
      updateInteractiveTheme(payload),
    onSuccess: async (saved) => {
      if (saved.userId !== userId) return;

      await client.cancelQueries({ queryKey });
      client.setQueryData(queryKey, saved);
      toast.success(t("settings.appearance.garden.saved"));
    },
    onError: () => {
      toast.error(t("settings.appearance.editor.saveError"));

      return client.resetQueries({ queryKey });
    },
  });

  const confirmed =
    session &&
    access.isSuccess &&
    access.isFetchedAfterMount &&
    !access.isPlaceholderData &&
    !access.isStale &&
    access.data.userId === userId
      ? access.data.interactiveTheme
      : undefined;

  return confirmed && userId
    ? {
        ...confirmed,
        isSaving: mutation.isPending,
        save: (settings: SakuraSettings, onSuccess?: () => void) =>
          mutation.mutate({ userId, active: true, settings }, { onSuccess }),
      }
    : undefined;
};
