import { createFileRoute, Outlet } from "@tanstack/react-router";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { BuildSearchList } from "@/components/build-finder/build-search-list";
import {
  useAreBuildSearchesRestored,
  useBuildSearches,
} from "@/hooks/use-build-searches";
import { t } from "@/i18n/messages";
import { wikiPageHead } from "@/lib/link-preview";

export const Route = createFileRoute("/simulator/build-finder/results")({
  component: BuildResultsLayout,
  head: () =>
    wikiPageHead({
      path: "/simulator/build-finder/results",
      title: t("buildFinder.results.title"),
      description: t("buildFinder.results.description"),
      noindex: true,
    }),
});

function BuildResultsLayout() {
  const isRestored = useAreBuildSearchesRestored();
  const entries = useBuildSearches();

  return (
    <div>
      <h1 className="sr-only">{t("buildFinder.results.title")}</h1>
      {!isRestored ? (
        <Skeleton className="h-64 w-full rounded-none" />
      ) : entries.length === 0 ? (
        <Outlet />
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start lg:grid-cols-[19rem_minmax(0,1fr)]">
          <div className="min-w-0 lg:sticky lg:top-(--page-column-top) lg:h-[calc(100dvh-var(--page-column-top))] lg:overflow-y-auto lg:border-r lg:border-border lg:[scrollbar-width:thin]">
            <BuildSearchList />
          </div>
          <Outlet />
        </div>
      )}
    </div>
  );
}
