import { createFileRoute } from "@tanstack/react-router";
import { RolesSettingsContent } from "@/features/guild/settings/roles/roles-settings-content";
import { SettingsListSkeleton } from "@/components/common/settings-list-skeleton";

export const Route = createFileRoute("/_authenticated/$guildId/settings/roles")(
  {
    staticData: {
      navigation: ({ t }) => ({
        label: t("common.breadcrumbs.roles"),
        tab: true,
      }),
    },
    component: RolesSettingsContent,
    pendingComponent: SettingsListSkeleton,
  },
);
