import { useSidebar } from "@lootlog/ui/components/sidebar";
import { MobileNavigation } from "@lootlog/ui/components/mobile-navigation";
import { Link } from "@tanstack/react-router";
import { Menu } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  resolveTabBarSections,
  type AppNavigationItemId,
  type AppNavigationSidebarItem,
} from "@/navigation/app-navigation";
import { useNavigationIcons } from "@/navigation/app-navigation-icons";

type AppTabBarProps = {
  items: readonly AppNavigationSidebarItem[];
  badges?: Partial<Record<AppNavigationItemId, number>>;
};

export const AppTabBar = ({ items, badges }: AppTabBarProps) => {
  const { t } = useTranslation();
  const icons = useNavigationIcons();
  const { openMobile, setOpenMobile } = useSidebar();
  const { tabs, overflow } = resolveTabBarSections(items);
  const current = items.find((item) => item.active && !tabs.includes(item));

  return (
    <MobileNavigation
      ariaLabel={t("layout.navigation.tabBar.ariaLabel")}
      items={[
        ...tabs.map((section) => ({
          id: section.id,
          label: section.shortLabel,
          icon: icons[section.id],
          active: section.active,
          badge: badges?.[section.id],
          render: <Link to={section.href} activeOptions={{ exact: true }} />,
        })),
        {
          id: "menu",
          label: t("layout.navigation.tabBar.menu"),
          icon: Menu,
          active: Boolean(current),
          badge: overflow.some((item) => (badges?.[item.id] ?? 0) > 0),
          render: (
            <button
              type="button"
              aria-haspopup="dialog"
              aria-expanded={openMobile}
              aria-label={
                current
                  ? t("layout.navigation.tabBar.menuWithSection", {
                      section: current.label,
                    })
                  : undefined
              }
              onClick={() => setOpenMobile(true)}
            />
          ),
        },
      ]}
    />
  );
};
