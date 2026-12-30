import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createOptimisticSettingsUpdate } from "@lootlog/client/optimistic-settings";
import {
  getGetPreferencesQueryKey,
  patchPreferences,
  useGetPreferences,
  type SettingsDocumentsResponseDto,
} from "@lootlog/client/main";
import {
  parseActivityFeedSettings,
  type ActivityFeedSettings,
} from "@lootlog/domain/activity-feed";
import { useTranslation } from "react-i18next";
import { toast } from "@lootlog/ui/lib/toast";
import { useUserPreferences } from "@/hooks/api/user/use-user-preferences";

const params = { domains: "general" };

const readSettings = (data: SettingsDocumentsResponseDto | undefined) =>
  parseActivityFeedSettings(data?.domains.general?.effective.activityFeed);

const withSettings = (
  data: SettingsDocumentsResponseDto,
  settings: ActivityFeedSettings,
): SettingsDocumentsResponseDto => {
  const general = data.domains.general;

  if (!general) return data;

  return {
    ...data,
    domains: {
      ...data.domains,
      general: {
        ...general,
        effective: { ...general.effective, activityFeed: settings },
      },
    },
  };
};

const applyFeedSettings = createOptimisticSettingsUpdate<
  SettingsDocumentsResponseDto,
  Partial<ActivityFeedSettings>
>(
  () => getGetPreferencesQueryKey(params),
  (data, patch) => withSettings(data, { ...readSettings(data), ...patch }),
);

export function useActivityFeedSettings() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { data: preferences } = useUserPreferences();

  const query = useGetPreferences(params, {
    query: { staleTime: 60_000, retry: false },
  });

  const mutation = useMutation({
    mutationKey: ["activityFeedSettings"],
    scope: { id: "activity-feed-settings" },
    mutationFn: (patch: Partial<ActivityFeedSettings>) => {
      if (!preferences) throw new Error("User preferences are not loaded");

      return patchPreferences({
        operations: [
          {
            domain: "general",
            scope: { type: "USER", id: preferences.userId },
            set: Object.fromEntries(
              Object.entries(patch).map(([key, value]) => [
                `activityFeed.${key}`,
                Array.isArray(value) ? [...value] : value,
              ]),
            ),
            unset: [],
          },
        ],
      });
    },
    onMutate: (patch) => applyFeedSettings(queryClient, patch),
    onSettled: (saved, _error, _patch, finish) => {
      finish?.(saved);
    },
    onError: () => {
      toast.error(t("statistics.feedSettingsError"));
    },
  });

  return {
    settings: readSettings(query.data),
    isReady: query.isSuccess || query.isError,
    canSave: preferences !== undefined && query.isSuccess,
    update: (patch: Partial<ActivityFeedSettings>) => mutation.mutate(patch),
  };
}
