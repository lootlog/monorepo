import { loadGuildSettings } from "@/lib/router/guild-settings-loader";
import { createFileRoute } from "@tanstack/react-router";
import { AnnouncementSettings } from "@/features/guild/settings/announcement/announcement-settings";
import { AnnouncementSettingsSkeleton } from "@/features/guild/settings/announcement/announcement-skeleton";

export const Route = createFileRoute(
  "/_authenticated/$guildId/settings/announcement",
)({
  staticData: {
    navigation: ({ t }) => ({
      label: t("common.breadcrumbs.announcement"),
      tab: true,
    }),
  },
  loader: loadGuildSettings,
  component: AnnouncementSettings,
  pendingComponent: AnnouncementSettingsSkeleton,
});
