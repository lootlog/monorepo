import { useLocation } from "@tanstack/react-router";
import { SidebarTrigger } from "@lootlog/ui/components/sidebar";
import { SkipLink } from "@lootlog/ui/components/skip-link";
import { t } from "@/i18n/messages";
import { findWikiSection } from "@/navigation/wiki-navigation";
import { WikiHeaderSearch } from "./wiki-header-search";
import { WikiUserMenu } from "./wiki-user-menu";

export function WikiTopBar() {
  const { pathname } = useLocation();
  const section = findWikiSection(pathname);
  const Icon = section?.icon;

  return (
    <header className="glass-bar sticky top-0 z-40 flex h-(--portal-header-height) shrink-0 items-center gap-2 border-b border-sidebar-border px-3 [--glass-bar-tint:var(--sidebar)] sm:px-4">
      <SkipLink target="main-content">{t("navigation.skipToContent")}</SkipLink>
      <SidebarTrigger className="md:hidden" />
      {section && Icon ? (
        <span className="flex min-w-0 items-center gap-2 px-1 text-sm font-semibold text-foreground">
          <Icon
            aria-hidden="true"
            className="size-4 shrink-0 text-muted-foreground"
          />
          <span className="truncate">{t(section.labelKey)}</span>
        </span>
      ) : null}
      <div className="ml-auto flex items-center gap-2 md:gap-3">
        <div className="max-lg:hidden">
          <WikiHeaderSearch variant="field" />
        </div>
        <div className="lg:hidden">
          <WikiHeaderSearch variant="icon" />
        </div>
        <div className="md:hidden">
          <WikiUserMenu />
        </div>
      </div>
    </header>
  );
}
