import { Link } from "@tanstack/react-router";
import { HorizontalMenu } from "@lootlog/ui/components/horizontal-menu";
import { PortalNavLink } from "@lootlog/ui/components/portal-nav-link";
import type { PageTab } from "./page-tabs-layout";
import { observeTopBarGlass } from "@lootlog/ui/lib/observe-top-bar-glass";

type PageTabsProps = {
  tabs: PageTab[];
  basePath: string;
  activeId: string;
  ariaLabel: string;
};

export const PageTabs = ({
  tabs,
  basePath,
  activeId,
  ariaLabel,
}: PageTabsProps) => (
  <HorizontalMenu
    aria-label={ariaLabel}
    data-page-tabs
    ref={observeTopBarGlass}
    data-list-tile
    className="glass-bar sticky top-(--page-sticky-top) z-20 h-(--page-tabs-height) border-b border-border"
  >
    {tabs.map((tab) => (
      <li key={tab.id}>
        <PortalNavLink
          variant="bar"
          active={tab.id === activeId}
          className="after:inset-y-2"
          render={
            <Link
              to={`${basePath}${tab.href}`}
              search={tab.search}
              preload="intent"
              resetScroll={false}
              activeOptions={{ exact: true }}
            />
          }
        >
          {tab.label}
        </PortalNavLink>
      </li>
    ))}
  </HorizontalMenu>
);
