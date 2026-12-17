import { RoleMeta } from "./role-meta";
import {
  getListTileLinkClassName,
  LIST_TILE_RULE_CLASS,
  LIST_TILE_HOVER_CLASS,
} from "@lootlog/ui/lib/list-tile";
import { PermissionCategoryTooltip } from "@/features/guild/settings/components/permission-category-tooltip";
import { discordRoleCssColor } from "@lootlog/domain/member-display-role";
import type { RoleResponseDtoOutput as GuildRole } from "@lootlog/client/main";
import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { getActivePermissionCategories } from "./active-permission-categories";

type RoleTileProps = {
  guildId: string;
  role: GuildRole;
};

export const RoleTile = ({ guildId, role }: RoleTileProps) => {
  const color = discordRoleCssColor(role.color) ?? "var(--foreground)";
  const activeCategories = getActivePermissionCategories(role.permissions);

  return (
    <div data-list-tile className={LIST_TILE_RULE_CLASS}>
      <Link
        to="/$guildId/settings/roles/$roleId"
        params={{ guildId, roleId: role.id }}
        className={cn(getListTileLinkClassName(false), LIST_TILE_HOVER_CLASS)}
      >
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="truncate text-sm font-semibold" style={{ color }}>
            {role.name}
          </span>
          <RoleMeta role={role} />
        </span>
        {activeCategories.length > 0 && (
          <span className="flex shrink-0 items-center gap-1 max-sm:hidden">
            {activeCategories.map(({ category, activePermissions }) => (
              <PermissionCategoryTooltip
                key={category.groupKey}
                category={category}
                activePermissions={activePermissions}
                side="top"
              />
            ))}
          </span>
        )}
      </Link>
    </div>
  );
};
