import { RoleMeta } from "./role-meta";
import { ROUTES } from "@/config/routes";
import { DetailNotFound } from "@/components/common/detail-not-found";
import { SettingsListError } from "@/components/common/settings-list-error";
import { RoleSettingsDetailSkeleton } from "./role-settings-detail-skeleton";
import { PermissionCategoryTooltip } from "@/features/guild/settings/components/permission-category-tooltip";
import { RolesForm } from "@/features/guild/settings/roles/components/roles-form";
import { discordRoleCssColor } from "@lootlog/domain/member-display-role";
import { useRolesControllerGetGuildRoles } from "@lootlog/client/main";
import { useParams } from "@tanstack/react-router";
import { ShieldX } from "lucide-react";
import { useTranslation } from "react-i18next";
import { DetailPage } from "@/components/common/detail-page";
import { getActivePermissionCategories } from "./active-permission-categories";

export const RoleSettingsDetailPage = () => {
  const { t } = useTranslation();

  const { guildId, roleId } = useParams({
    from: "/_authenticated/$guildId/settings/roles_/$roleId",
  });

  const {
    data: roles,
    isError,
    isFetching,
    refetch,
  } = useRolesControllerGetGuildRoles({ guildId });

  const role = roles?.find((item) => item.id === roleId) ?? null;

  if (roles && !role) {
    return (
      <DetailNotFound
        icon={ShieldX}
        title={t("settings.roles.roleNotFound")}
        description={t("settings.roles.roleNotFoundDescription")}
        backTo={ROUTES.guild.settings.roles(guildId)}
        backLabel={t("settings.roles.backToList")}
      />
    );
  }

  if (!role) {
    return isError ? (
      <SettingsListError
        title={t("settings.roles.empty.loadError")}
        isRetrying={isFetching}
        onRetry={() => void refetch()}
      />
    ) : (
      <RoleSettingsDetailSkeleton />
    );
  }

  const color = discordRoleCssColor(role.color) ?? "var(--foreground)";
  const activeCategories = getActivePermissionCategories(role.permissions);

  return (
    <DetailPage
      name={role.name}
      media={
        <span
          aria-hidden
          className="size-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: color }}
        />
      }
      nameStyle={{ color }}
      meta={
        <>
          <RoleMeta role={role} />
          {activeCategories.length > 0 && (
            <span className="flex items-center gap-1">
              {activeCategories.map(({ category, activePermissions }) => (
                <PermissionCategoryTooltip
                  key={category.groupKey}
                  category={category}
                  activePermissions={activePermissions}
                  side="bottom"
                />
              ))}
            </span>
          )}
        </>
      }
    >
      <RolesForm key={role.id} role={role} />
    </DetailPage>
  );
};
