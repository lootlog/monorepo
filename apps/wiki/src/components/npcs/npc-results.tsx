import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { TooltipProvider } from "@lootlog/ui/components/tooltip";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { cn } from "cn";
import { ShowMoreResults } from "@/components/common/show-more-results";
import { t } from "@/i18n/messages";
import {
  npcResultsQueryOptions,
  RESULTS_PAGE_SIZE,
} from "@/lib/catalog-page-queries";
import { CATALOG_MAX_HITS } from "@/lib/catalog-pages";
import { ITEM_LIST_CLASS } from "@/lib/item-list-layout";
import type { NpcSearchParams } from "@/lib/npcs-search";
import { NpcCard } from "./npc-card";
import { formatNumber } from "@lootlog/domain/locale";
import { ErrorNotice } from "@lootlog/ui/components/error-notice";
import { SearchResultsSection } from "@/components/common/search-results-section";

type NpcResultsProps = {
  params: NpcSearchParams;
  query: string;
  filters?: ReactNode;
};

export function NpcResults({ params, query, filters }: NpcResultsProps) {
  const {
    data,
    isError,
    isPlaceholderData,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    ...npcResultsQueryOptions(params),
    placeholderData: keepPreviousData,
  });

  const npcs = data?.pages.flatMap((page) => page.hits);
  const total = data?.pages[0]?.estimatedTotalHits ?? 0;
  const reachable = Math.min(total, CATALOG_MAX_HITS);
  const appendedFrom = data?.pages[0]?.hits.length ?? 0;

  return (
    <SearchResultsSection
      id="npcs-results"
      summary={
        data
          ? t("search.results", { count: formatNumber(total) })
          : t("search.loading")
      }
      filters={filters}
    >
      {isError ? (
        <ErrorNotice>{t("catalog.loadError")}</ErrorNotice>
      ) : npcs?.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("search.noResults")}</p>
      ) : (
        <TooltipProvider delay={100}>
          <ul
            aria-busy={!npcs || isPlaceholderData || undefined}
            className={cn(
              ITEM_LIST_CLASS,
              "transition-opacity duration-200 motion-reduce:transition-none",
              isPlaceholderData && "opacity-60",
            )}
          >
            {npcs
              ? npcs.map((npc, index) => (
                  <li
                    key={npc.key}
                    className={cn(
                      index >= appendedFrom &&
                        "animate-rise-in motion-reduce:animate-none",
                    )}
                  >
                    <NpcCard npc={npc} highlight={query} />
                  </li>
                ))
              : Array.from({ length: 12 }, (_, index) => (
                  <li key={index}>
                    <Skeleton className="my-1.5 h-14 rounded-md" />
                  </li>
                ))}
          </ul>
        </TooltipProvider>
      )}
      {npcs && hasNextPage ? (
        <ShowMoreResults
          shown={npcs.length}
          total={reachable}
          next={Math.min(RESULTS_PAGE_SIZE, reachable - npcs.length)}
          isLoading={isFetchingNextPage}
          onShowMore={() => void fetchNextPage()}
        />
      ) : null}
    </SearchResultsSection>
  );
}
