import { createFileRoute, stripSearchParams } from "@tanstack/react-router";
import { BROWSER_LAYOUT } from "@/components/layout/wiki-layout-options";
import { startTransition } from "react";
import { ActiveFilterChips } from "@/components/common/active-filter-chips";
import { NpcResults } from "@/components/npcs/npc-results";
import { NpcsFilterPanel } from "@/components/npcs/npcs-filter-panel";
import { useDebouncedQuery } from "@/hooks/use-debounced-query";
import { t } from "@/i18n/messages";
import {
  npcResultsQueryOptions,
  prefetchPageQueries,
} from "@/lib/catalog-page-queries";
import { formatCatalogMonth } from "@/lib/catalog-days";
import { wikiPageHead } from "@/lib/link-preview";
import {
  hasEventMonsters,
  isNpcFilterType,
  npcKindLabel,
} from "@/lib/npc-types";
import {
  effectiveNpcSort,
  NPC_SORT_OPTIONS,
  type NpcsSearch,
  toNpcCatalogParams,
  validateNpcsSearch,
} from "@/lib/npcs-search";
import { EMPTY_NPCS_SEARCH } from "@/navigation/wiki-navigation";
import { SearchPage } from "@/components/common/search-page";
import { SearchQueryField } from "@/components/common/search-query-field";
import { SortSelect } from "@/components/common/sort-select";

type ActiveFilter = {
  key: string;
  label: string;
  clear: Partial<NpcsSearch>;
};

const activeFilters = (search: NpcsSearch): ActiveFilter[] => {
  const type = isNpcFilterType(search.types) ? search.types : undefined;

  return [
    ...(type
      ? [{ key: "types", label: npcKindLabel(type), clear: { types: "" } }]
      : []),
    ...(search.events && hasEventMonsters(type)
      ? [
          {
            key: "events",
            label: t(`filters.eventOptions.${search.events}`),
            clear: { events: "" as const },
          },
        ]
      : []),
    ...(search.minLevel !== undefined || search.maxLevel !== undefined
      ? [
          {
            key: "level",
            label: t("filters.levelChip", {
              min: search.minLevel ?? 1,
              max: search.maxLevel ?? "∞",
            }),
            clear: { minLevel: undefined, maxLevel: undefined },
          },
        ]
      : []),
    ...(search.firstSeen
      ? [
          {
            key: "firstSeen",
            label: t("npcs.firstSeenChip", {
              month: formatCatalogMonth(search.firstSeen),
            }),
            clear: { firstSeen: "" },
          },
        ]
      : []),
  ];
};

export const Route = createFileRoute("/npcs/")({
  staticData: { wikiLayout: BROWSER_LAYOUT },
  component: NpcsRoute,
  loaderDeps: ({ search }) => ({ params: toNpcCatalogParams(search) }),
  loader: ({ deps, context: { queryClient } }) =>
    prefetchPageQueries(
      queryClient.prefetchInfiniteQuery(npcResultsQueryOptions(deps.params)),
    ),
  head: () =>
    wikiPageHead({
      path: "/npcs",
      title: t("meta.npcsTitle"),
      description: t("meta.npcsDescription"),
    }),
  validateSearch: validateNpcsSearch,
  search: { middlewares: [stripSearchParams(EMPTY_NPCS_SEARCH)] },
});

function NpcsRoute() {
  const navigate = Route.useNavigate();
  const search = Route.useSearch();

  const change = (update: Partial<NpcsSearch>) =>
    startTransition(() => {
      void navigate({
        replace: true,
        search: (current) => ({ ...current, ...update }),
      });
    });

  const [query, setQuery] = useDebouncedQuery(search.query, (next) =>
    change({ query: next }),
  );

  const filters = activeFilters(search);
  const panel = <NpcsFilterPanel search={search} onChange={change} />;

  return (
    <SearchPage
      title={t("npcs.title")}
      filterCount={filters.length}
      filters={panel}
      toolbar={
        <>
          <SearchQueryField
            value={query}
            onChange={setQuery}
            label={t("search.queryLabel")}
            placeholder={t("npcs.queryPlaceholder")}
          />
          <SortSelect
            value={effectiveNpcSort(search)}
            options={NPC_SORT_OPTIONS}
            labelOf={(sort) => t(`npcs.sortOptions.${sort}`)}
            onChange={(sort) => change({ sort })}
          />
        </>
      }
    >
      <NpcResults
        params={toNpcCatalogParams(search)}
        query={search.query}
        filters={
          <ActiveFilterChips
            filters={filters.map((filter) => ({
              key: filter.key,
              label: filter.label,
              onRemove: () => change(filter.clear),
            }))}
            onClearAll={() =>
              change({ ...EMPTY_NPCS_SEARCH, query: search.query })
            }
          />
        }
      />
    </SearchPage>
  );
}
