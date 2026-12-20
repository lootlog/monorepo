import {
  useUpdateUserPreferences,
  useUserPreferences,
} from "@/hooks/api/user/use-user-preferences";
import { toast } from "@lootlog/ui/lib/toast";
import { useTranslation } from "react-i18next";

const withGuildHidden = (
  hiddenGuildIds: string[],
  guildId: string,
  hidden: boolean,
) => {
  if (!hidden) {
    return hiddenGuildIds.filter((hiddenGuildId) => hiddenGuildId !== guildId);
  }

  return hiddenGuildIds.includes(guildId)
    ? hiddenGuildIds
    : [...hiddenGuildIds, guildId];
};

export const useGuildVisibilityToggle = () => {
  const { t } = useTranslation();
  const preferencesQuery = useUserPreferences();

  const { mutate: updatePreferences, mutateFromCurrent } =
    useUpdateUserPreferences();

  return (guildId: string, guildName: string, isHidden: boolean) => {
    updatePreferences(
      {
        hiddenGuildIds: withGuildHidden(
          preferencesQuery.data?.hiddenGuildIds ?? [],
          guildId,
          !isHidden,
        ),
      },
      {
        onSuccess: () => {
          toast.success(
            t(
              isHidden
                ? "settings.servers.shownToast"
                : "settings.servers.hiddenToast",
              { name: guildName },
            ),
            {
              action: {
                label: t("common.actions.undo"),
                onClick: () =>
                  mutateFromCurrent((current) => ({
                    hiddenGuildIds: withGuildHidden(
                      current?.hiddenGuildIds ?? [],
                      guildId,
                      isHidden,
                    ),
                  })),
              },
            },
          );
        },
        onError: () => {
          toast.error(t("settings.servers.saveError"));
        },
      },
    );
  };
};
