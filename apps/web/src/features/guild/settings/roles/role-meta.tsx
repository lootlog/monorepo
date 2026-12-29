import { MetaItem } from "@/components/common/meta-item";
import type { RoleResponseDto as GuildRole } from "@lootlog/client/main";
import { useTranslation } from "react-i18next";

export const RoleMeta = ({ role }: { role: GuildRole }) => {
  const { t } = useTranslation();

  return (
    <MetaItem
      className="flex-wrap whitespace-normal gap-y-0 leading-5"
      label={t("settings.roles.levelRangeTitle")}
    >
      {t("settings.roles.levelRange", {
        from: role.lvlRangeFrom,
        to: role.lvlRangeTo,
      })}
      <span aria-hidden>·</span>
      {role.permissions.length > 0
        ? t("settings.roles.permissionCountCompact", {
            count: role.permissions.length,
          })
        : t("settings.roles.noPermissions")}
    </MetaItem>
  );
};
