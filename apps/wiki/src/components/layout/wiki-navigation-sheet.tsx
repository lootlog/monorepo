import { Link, useLocation } from "@tanstack/react-router";
import { PortalBrand } from "@lootlog/ui/components/portal-brand";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@lootlog/ui/components/sidebar";
import { useItemComparison } from "@/contexts/item-comparison-context";
import { t } from "@/i18n/messages";
import {
  findWikiSection,
  WIKI_NAVIGATION_GROUPS,
} from "@/navigation/wiki-navigation";
import { WikiNavigationCount } from "./wiki-navigation-count";

const GROUP_LABEL_KEYS = [
  undefined,
  "navigation.browse",
  "navigation.tools",
] as const;

export function WikiNavigationSheet() {
  const { pathname } = useLocation();
  const { isMobile, setOpenMobile } = useSidebar();
  const activeSection = findWikiSection(pathname);
  const comparison = useItemComparison();

  if (!isMobile) return null;

  return (
    <Sidebar>
      <SidebarHeader className="h-14 justify-center border-b border-sidebar-border bg-sidebar px-4">
        <PortalBrand
          home={<Link to="/" onClick={() => setOpenMobile(false)} />}
          title={`${t("header.brand")} ${t("header.brandSuffix")}`}
          section={t("header.brandSuffix")}
        />
      </SidebarHeader>
      <SidebarContent className="bg-sidebar">
        {WIKI_NAVIGATION_GROUPS.map((sections, index) => {
          const labelKey = GROUP_LABEL_KEYS[index];

          return (
            <SidebarGroup key={sections[0]?.link.to}>
              {labelKey ? (
                <SidebarGroupLabel>{t(labelKey)}</SidebarGroupLabel>
              ) : null}
              <SidebarMenu>
                {sections.map((section) => {
                  const Icon = section.icon;

                  return (
                    <SidebarMenuItem key={section.link.to}>
                      <SidebarMenuButton
                        size="lg"
                        isActive={section === activeSection}
                        onClick={() => setOpenMobile(false)}
                        render={<Link {...section.link} />}
                        className="text-muted-foreground hover:bg-primary/10 hover:text-primary data-[active=true]:bg-primary/12 data-[active=true]:text-primary"
                      >
                        <Icon aria-hidden="true" />
                        <span>{t(section.labelKey)}</span>
                      </SidebarMenuButton>
                      {section.link.to === "/compare" ? (
                        <SidebarMenuBadge className="top-3.5 right-2 px-0">
                          <WikiNavigationCount
                            count={comparison.items.length}
                          />
                        </SidebarMenuBadge>
                      ) : null}
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroup>
          );
        })}
      </SidebarContent>
    </Sidebar>
  );
}
