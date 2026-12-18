import { useGuildNavigation } from "./use-guild-navigation";
import { useSidebar } from "@lootlog/ui/components/sidebar";
import { useTranslation } from "react-i18next";
import { cn } from "cn";
import { Lock } from "lucide-react";
import type { FC } from "react";
import { SidebarNav } from "./sidebar-nav/sidebar-nav";
import type { MenuItem } from "./sidebar-nav/types";
import { GuildSidebarHeader } from "./guild-sidebar-header";
import { GuildPinnedEventsSection } from "./guild-pinned-events-section";
import { CollapsePresence } from "@/components/common/collapse-presence";
import type { AppNavigationItemId } from "@/navigation/app-navigation";
import { APP_NAVIGATION_ICONS } from "@/navigation/app-navigation-icons";

function getNavigationIcon(id: AppNavigationItemId, highlighted: boolean) {
  const Icon = APP_NAVIGATION_ICONS[id];

  return <Icon className={cn("mr-1 size-4", highlighted && "text-primary")} />;
}

type GuildsSidebarNavProps = {
  routeFailure?: "forbidden" | "unavailable";
};

export const GuildsSidebarNav: FC<GuildsSidebarNavProps> = ({
  routeFailure,
}) => {
  const { setOpenMobile } = useSidebar();
  const { t } = useTranslation();
  const { guildId, sidebarItems, canViewEvents, badges } = useGuildNavigation();

  const menuItems: MenuItem[] = sidebarItems.map((item) => {
    const activeCount = badges[item.id] ?? 0;
    const hasActiveCount = activeCount > 0;

    return {
      active: item.active,
      available: true,
      enabled: item.visible,
      icon: getNavigationIcon(item.id, hasActiveCount),
      label: item.label,
      path: item.href,
      group: item.group,
      isHighlighted: item.id === "organization-wrapped",
      badge: hasActiveCount
        ? { content: activeCount, variant: "default" }
        : undefined,
    };
  });

  const handleItemClick = () => {
    setOpenMobile(false);
  };

  const sidebarHeader = (
    <GuildSidebarHeader
      guildId={guildId}
      isRouteFailed={routeFailure !== undefined}
    />
  );

  return (
    <SidebarNav
      items={menuItems}
      header={sidebarHeader}
      beforeItems={
        <>
          <CollapsePresence open={routeFailure === "forbidden"}>
            <p className="flex items-center gap-2.5 px-5 pt-5 text-sm font-medium text-muted-foreground">
              <Lock aria-hidden="true" className="size-4 shrink-0" />
              {t("layout.guildsSelector.noAccess")}
            </p>
          </CollapsePresence>
          <GuildPinnedEventsSection
            key={guildId}
            guildId={guildId ?? ""}
            enabled={canViewEvents}
            onNavigate={handleItemClick}
          />
        </>
      }
      ariaLabel={t("layout.navigation.guildAriaLabel")}
    />
  );
};
