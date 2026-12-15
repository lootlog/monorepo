import { BetaBadge } from "@/components/common/beta-badge";
import { PageTabs } from "@/components/common/page-tabs";
import { RouteTabLink } from "@/components/common/route-tab-link";
import { useBuildSearches } from "@/hooks/use-build-searches";
import { t } from "@/i18n/messages";
import { runningSearch } from "@/lib/build-finder/build-search-store";

export function BuildFinderNav() {
  const entries = useBuildSearches();
  const active = runningSearch(entries);

  const share =
    active?.status === "running"
      ? Math.round((active.progress?.share ?? 0) * 100)
      : null;

  return (
    <PageTabs label={t("buildFinder.nav.sections")}>
      <li>
        <RouteTabLink
          to="/simulator/build-finder"
          activeOptions={{ exact: true }}
        >
          {t("buildFinder.nav.searchTab")}
          <BetaBadge />
        </RouteTabLink>
      </li>
      <li>
        <RouteTabLink to="/simulator/build-finder/results">
          {t("buildFinder.nav.resultsTab")}
          {share === null ? (
            entries.length > 0 ? (
              <span className="rounded-full bg-muted px-1.5 text-xs font-semibold text-muted-foreground tabular-nums">
                {entries.length}
              </span>
            ) : null
          ) : (
            <span
              role="status"
              aria-label={t("buildFinder.nav.running", { share })}
              className="flex items-center gap-1 rounded-full bg-primary/15 px-1.5 text-xs font-semibold text-primary tabular-nums"
            >
              <span
                aria-hidden="true"
                className="size-1.5 animate-pulse rounded-full bg-primary"
              />
              {share}%
            </span>
          )}
        </RouteTabLink>
      </li>
    </PageTabs>
  );
}
