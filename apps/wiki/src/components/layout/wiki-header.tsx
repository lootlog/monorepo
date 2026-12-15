import { Link, useLocation } from "@tanstack/react-router";
import { PortalHeader } from "@lootlog/ui/components/portal-header";
import { t } from "@/i18n/messages";
import { findWikiSection, WIKI_NAVIGATION } from "@/navigation/wiki-navigation";
import { WikiToolsRunningDot } from "./wiki-tools-running-dot";
import { WikiHeaderSearch } from "./wiki-header-search";
import { WikiNotifications } from "./wiki-notifications";
import { WikiNavigationMenu } from "./wiki-navigation-menu";
import { WikiSectionBadge } from "./wiki-section-badge";
import { WikiUserMenu } from "./wiki-user-menu";

const GROUP_LABELS = new Map([
  ["browse", t("navigation.browse")],
  ["tools", t("navigation.tools")],
]);

export function WikiHeader() {
  const { pathname } = useLocation();
  const activeSection = findWikiSection(pathname);

  return (
    <PortalHeader
      title={`${t("header.brand")} ${t("header.brandSuffix")}`}
      section={t("header.brandSuffix")}
      home={<Link to="/" />}
      links={WIKI_NAVIGATION.map((section) => {
        const Icon = section.icon;

        return {
          id: section.link.to,
          label: t(section.labelKey),
          active: section === activeSection,
          render: <Link {...section.link} />,
          icon: <Icon aria-hidden="true" />,
          badge: <WikiSectionBadge section={section} />,
          group: section.group && GROUP_LABELS.get(section.group),
        };
      })}
      navigation={<WikiNavigationMenu activeSection={activeSection} />}
      search={<WikiHeaderSearch variant="field" />}
      compactSearch={<WikiHeaderSearch variant="icon" />}
      actions={
        <>
          <WikiNotifications />
          <WikiUserMenu />
        </>
      }
      menuIndicator={<WikiToolsRunningDot />}
      labels={{
        skipToContent: t("navigation.skipToContent"),
        navigation: t("navigation.ariaLabel"),
        menu: t("navigation.menu"),
        closeNavigation: t("navigation.closeMenu"),
      }}
    />
  );
}
