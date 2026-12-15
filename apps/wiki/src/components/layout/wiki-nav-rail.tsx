import { Link, useLocation } from "@tanstack/react-router";
import { LootlogMark } from "@lootlog/ui/components/lootlog-mark";
import { NavRail } from "@lootlog/ui/components/nav-rail";
import { NavRailGroup } from "@lootlog/ui/components/nav-rail-group";
import { NavRailLink } from "@lootlog/ui/components/nav-rail-link";
import { useItemComparison } from "@/contexts/item-comparison-context";
import { t } from "@/i18n/messages";
import {
  findWikiSection,
  WIKI_NAVIGATION_GROUPS,
} from "@/navigation/wiki-navigation";
import { WikiNavigationCount } from "./wiki-navigation-count";
import { WikiRailUserMenu } from "./wiki-rail-user-menu";

export function WikiNavRail() {
  const { pathname } = useLocation();
  const activeSection = findWikiSection(pathname);
  const comparison = useItemComparison();

  return (
    <NavRail
      aria-label={t("navigation.ariaLabel")}
      className="sticky top-0 z-30 h-[calc(100dvh-var(--wiki-dock-height,0rem))] max-md:hidden"
    >
      <Link
        to="/"
        aria-label={`${t("header.brand")} ${t("header.brandSuffix")}`}
        className="flex h-14 shrink-0 items-center justify-center border-b border-sidebar-border outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        <LootlogMark className="size-7" />
      </Link>
      {WIKI_NAVIGATION_GROUPS.map((sections) => (
        <NavRailGroup key={sections[0]?.link.to}>
          {sections.map((section) => {
            const Icon = section.icon;

            return (
              <NavRailLink
                key={section.link.to}
                render={<Link {...section.link} />}
                icon={<Icon aria-hidden="true" />}
                label={t(section.shortLabelKey)}
                title={t(section.labelKey)}
                active={section === activeSection}
                badge={
                  section.link.to === "/compare" ? (
                    <WikiNavigationCount count={comparison.items.length} />
                  ) : undefined
                }
              />
            );
          })}
        </NavRailGroup>
      ))}
      <WikiRailUserMenu />
    </NavRail>
  );
}
