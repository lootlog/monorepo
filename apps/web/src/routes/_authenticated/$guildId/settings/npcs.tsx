import { createFileRoute } from "@tanstack/react-router";
import { NpcsSettingsContent } from "@/features/guild/settings/npcs/npcs-settings-content";
import { NpcsSettingsSkeleton } from "@/features/guild/settings/npcs/npcs-skeleton";

export const Route = createFileRoute("/_authenticated/$guildId/settings/npcs")({
  staticData: {
    navigation: ({ t }) => ({
      label: t("common.breadcrumbs.settingsNpcs"),
      tab: true,
    }),
  },
  component: NpcsSettingsContent,
  pendingComponent: NpcsSettingsSkeleton,
});
