import { HorizontalMenu } from "@lootlog/ui/components/horizontal-menu";
import { BetaBadge } from "@/components/common/beta-badge";
import { RouteTabLink } from "@/components/common/route-tab-link";
import { useBuildSearches } from "@/hooks/use-build-searches";
import { runningSearch } from "@/lib/build-finder/build-search-store";
import { t } from "@/i18n/messages";

export function FightNav() {
  const entries = useBuildSearches();
  const active = runningSearch(entries);

  const share =
    active?.status === "running"
      ? Math.round((active.progress?.share ?? 0) * 100)
      : null;

  return (
    <HorizontalMenu aria-label={t("fightPage.sections")} className="h-10">
      <li>
        <RouteTabLink to="/simulator/$side" params={{ side: "mine" }}>
          {t("fightPage.myTab")}
        </RouteTabLink>
      </li>
      <li>
        <RouteTabLink to="/simulator/$side" params={{ side: "opponent" }}>
          {t("fightPage.opponentTab")}
        </RouteTabLink>
      </li>
      <li>
        <RouteTabLink to="/simulator" activeOptions={{ exact: true }}>
          {t("fightPage.analysisTab")}
        </RouteTabLink>
      </li>
      <li
        aria-hidden="true"
        role="presentation"
        className="mx-2 w-px self-center bg-border [block-size:1.25rem]"
      />
      <li>
        <RouteTabLink
          to="/simulator/build-finder"
          activeOptions={{ exact: true }}
        >
          {t("fightPage.buildFinderTab")}
          <BetaBadge />
        </RouteTabLink>
      </li>
      <li>
        <RouteTabLink to="/simulator/build-finder/results">
          {t("fightPage.buildResultsTab")}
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
    </HorizontalMenu>
  );
}
