import { useLayoutEffect, useSyncExternalStore } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getGetInteractiveThemeQueryKey,
  updateInteractiveTheme,
  type UpdateInteractiveThemeDto,
  useGetInteractiveTheme,
} from "@lootlog/client/main";
import type { SessionData } from "@/hooks/auth/use-session";
import {
  DEFAULT_SAKURA_SETTINGS,
  type SakuraSettings,
} from "@lootlog/schema/interactive-theme";
import { toast } from "@lootlog/ui/lib/toast";
import { useTranslation } from "react-i18next";

const subscribeOnline = (notify: () => void) => {
  window.addEventListener("online", notify);
  window.addEventListener("offline", notify);

  return () => {
    window.removeEventListener("online", notify);
    window.removeEventListener("offline", notify);
  };
};

const isOnline = () => navigator.onLine;

export const useInteractiveTheme = (
  session: SessionData | null | undefined,
  inGallery: boolean,
) => {
  const { t } = useTranslation();
  const client = useQueryClient();
  const online = useSyncExternalStore(subscribeOnline, isOnline);
  const userId = online ? session?.user.id : undefined;

  const queryKey = [
    ...getGetInteractiveThemeQueryKey(),
    userId,
    session?.session.id,
  ];

  const access = useGetInteractiveTheme({
    query: {
      queryKey,
      enabled: !!userId,
      gcTime: 0,
      placeholderData: undefined,
      retry: false,
      refetchOnMount: "always",
      refetchOnWindowFocus: "always",
      refetchOnReconnect: "always",
      staleTime: ({ state }) =>
        state.data?.interactiveTheme?.active === false ? Infinity : 90_000,
      refetchInterval: ({ state }) =>
        state.data?.interactiveTheme?.active || inGallery ? 60_000 : false,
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

  const standard =
    access.isFetchedAfterMount &&
    access.isSuccess &&
    access.data.userId === userId &&
    !confirmed?.active;

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- Keep the initial HTML indicator neutral until this session confirms the standard artwork
  useLayoutEffect(() => {
    if (!standard) return;
    const root = document.documentElement;
    root.setAttribute("data-standard-loader", "");

    return () => root.removeAttribute("data-standard-loader");
  }, [standard]);

  return confirmed && userId
    ? {
        userId,
        active: confirmed.active,
        settings: { ...DEFAULT_SAKURA_SETTINGS, ...confirmed.settings },
        isSaving: mutation.isPending,
        save: (settings: SakuraSettings, onSuccess?: () => void) =>
          mutation.mutate({ userId, active: true, settings }, { onSuccess }),
      }
    : undefined;
};
