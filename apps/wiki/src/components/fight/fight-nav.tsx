import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { HorizontalMenu } from "@lootlog/ui/components/horizontal-menu";
import { BetaBadge } from "@/components/common/beta-badge";
import { runningSearch, useBuildSearch } from "@/contexts/build-search-context";
import { t } from "@/i18n/messages";

export type FightPage =
  | "analysis"
  | "mine"
  | "opponent"
  | "buildFinder"
  | "buildResults";

type FightNavProps = {
  current: FightPage;
};

const LINK_CLASS =
  "gap-2 text-sm font-medium outline-none transition-colors after:pointer-events-none after:absolute after:inset-x-1 after:inset-y-2 after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring";

export function FightNav({ current }: FightNavProps) {
  const { entries } = useBuildSearch();
  const active = runningSearch(entries);

  const share =
    active?.status === "running"
      ? Math.round((active.progress?.share ?? 0) * 100)
      : null;

  const linkClass = (page: FightPage) =>
    cn(
      LINK_CLASS,
      page === current
        ? "text-foreground"
        : "text-muted-foreground hover:text-foreground",
    );

  return (
    <HorizontalMenu aria-label={t("fightPage.sections")} className="h-10">
      <li>
        <Link
          to="/fight"
          search={{ tab: "mine" }}
          className={linkClass("mine")}
        >
          {t("fightPage.myTab")}
        </Link>
      </li>
      <li>
        <Link
          to="/fight"
          search={{ tab: "opponent" }}
          className={linkClass("opponent")}
        >
          {t("fightPage.opponentTab")}
        </Link>
      </li>
      <li>
        <Link
          to="/fight"
          search={{ tab: undefined }}
          activeOptions={{ explicitUndefined: true }}
          className={linkClass("analysis")}
        >
          {t("fightPage.analysisTab")}
        </Link>
      </li>
      <li
        aria-hidden="true"
        role="presentation"
        className="mx-2 w-px self-center bg-border [block-size:1.25rem]"
      />
      <li>
        <Link
          to="/build-finder"
          activeOptions={{ exact: true }}
          className={linkClass("buildFinder")}
        >
          {t("fightPage.buildFinderTab")}
          <BetaBadge />
        </Link>
      </li>
      <li>
        <Link to="/build-finder/results" className={linkClass("buildResults")}>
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
        </Link>
      </li>
    </HorizontalMenu>
  );
}
