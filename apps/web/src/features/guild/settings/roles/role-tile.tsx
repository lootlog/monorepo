import { Shield } from "lucide-react";
import { SettingsTileContent } from "../components/settings-tile-content";
import { RoleMeta } from "./role-meta";
import {
  getListTileLinkClassName,
  LIST_TILE_RULE_CLASS,
  LIST_TILE_HOVER_CLASS,
} from "@lootlog/ui/lib/list-tile";
import { PermissionCategoryTooltip } from "@/features/guild/settings/components/permission-category-tooltip";
import { discordRoleCssColor } from "@lootlog/domain/member-display-role";
import type { RoleResponseDto as GuildRole } from "@lootlog/client/main";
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
        className={cn(
          getListTileLinkClassName(false),
          LIST_TILE_HOVER_CLASS,
          "group/tile",
        )}
      >
        <SettingsTileContent
          icon={Shield}
          title={<span style={{ color }}>{role.name}</span>}
          marks={
            activeCategories.length > 0 && (
              <span className="flex max-w-[40%] flex-wrap justify-end items-center gap-1 max-sm:hidden">
                {activeCategories.map(({ category, activePermissions }) => (
                  <PermissionCategoryTooltip
                    key={category.groupKey}
                    category={category}
                    activePermissions={activePermissions}
                    side="top"
                  />
                ))}
              </span>
            )
          }
        >
          <RoleMeta role={role} />
        </SettingsTileContent>
      </Link>
    </div>
  );
};
