import {
  useMutation,
  useMutationState,
  useQueryClient,
  type MutationState,
} from "@tanstack/react-query";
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

const MUTATION_KEY = ["activityFeedSettings"];

const readSettings = (data: SettingsDocumentsResponseDto | undefined) =>
  parseActivityFeedSettings(data?.domains.general?.effective.activityFeed);

export function useActivityFeedSettings() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const queryKey = getGetPreferencesQueryKey(params);
  const { data: preferences } = useUserPreferences();

  const query = useGetPreferences(params, {
    query: { staleTime: 60_000, retry: false },
  });

  const pending = useMutationState<
    MutationState<
      SettingsDocumentsResponseDto,
      Error,
      Partial<ActivityFeedSettings>
    >
  >({ filters: { mutationKey: MUTATION_KEY, status: "pending" } });

  const mutation = useMutation({
    mutationKey: MUTATION_KEY,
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
    onError: () => {
      toast.error(t("statistics.feedSettingsError"));
    },
    onSuccess: async (data) => {
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData(queryKey, data);
    },
  });

  const settings = { ...readSettings(query.data) };

  for (const { variables } of pending) Object.assign(settings, variables);

  return {
    settings,
    isReady: query.isSuccess || query.isError,
    canSave: preferences !== undefined && query.isSuccess,
    update: (patch: Partial<ActivityFeedSettings>) => mutation.mutate(patch),
  };
}
