import { createFileRoute, stripSearchParams } from "@tanstack/react-router";
import { BROWSER_LAYOUT } from "@/components/layout/wiki-layout-options";
import { startTransition } from "react";
import { NpcResults } from "@/components/npcs/npc-results";
import { NpcsFilterPanel } from "@/components/npcs/npcs-filter-panel";
import { useDebouncedQuery } from "@lootlog/ui/hooks/use-debounced-query";
import { t } from "@/i18n/messages";
import {
  npcResultsQueryOptions,
  prefetchPageQueries,
} from "@/lib/catalog-page-queries";
import { formatCatalogMonth } from "@/lib/catalog-days";
import { wikiPageHead } from "@/lib/link-preview";
import { npcKindLabel } from "@/lib/npc-types";
import { levelRangeChipLabel } from "@/lib/level-brackets";
import {
  effectiveNpcSort,
  NPC_SORT_OPTIONS,
  npcEvents,
  npcFilterTypes,
  type NpcsSearch,
  toNpcCatalogParams,
  validateNpcsSearch,
} from "@/lib/npcs-search";
import { EMPTY_NPCS_SEARCH } from "@/navigation/wiki-navigation";
import { SearchPage } from "@/components/common/search-page";
import { SortSelect } from "@/components/common/sort-select";
import { SearchQuickFilters } from "@/components/common/search-quick-filters";
import { createSavedFilterStore } from "@/lib/saved-filters";

const savedNpcFilters = createSavedFilterStore("lootlog.wiki.npcFilters");

const NPC_PRESETS = (
  [
    { id: "titansAndColossi", search: { types: "TITAN,COLOSSUS" } },
    { id: "eventHeroes", search: { types: "HERO", events: "only" } },
    { id: "elites2", search: { types: "ELITE2" } },
    { id: "newest", search: { sort: "firstSeenOn:desc" } },
  ] as const satisfies ReadonlyArray<{
    id: string;
    search: Partial<NpcsSearch>;
  }>
).map(({ id, search }) => ({
  id,
  label: t(`quickFilters.npcs.${id}`),
  search,
}));

const MAX_LISTED_TYPES = 3;

type ActiveFilter = {
  key: string;
  label: string;
  clear: Partial<NpcsSearch>;
};

const activeFilters = (search: NpcsSearch): ActiveFilter[] => {
  const types = npcFilterTypes(search);
  const events = npcEvents(search);

  return [
    ...(search.types
      ? [
          {
            key: "types",
            label:
              types.length > MAX_LISTED_TYPES
                ? t("npcs.typesChip", { count: types.length })
                : types.map(npcKindLabel).join(", "),
            clear: { types: "" },
          },
        ]
      : []),
    ...(events !== undefined && search.events
      ? [
          {
            key: "events",
            label: t(`npcs.eventChips.${events}`),
            clear: { events: "" as const },
          },
        ]
      : []),
    ...(search.minLevel !== undefined || search.maxLevel !== undefined
      ? [
          {
            key: "level",
            label: levelRangeChipLabel(search.minLevel, search.maxLevel),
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
  validateSearch: validateNpcsSearch,
  search: { middlewares: [stripSearchParams(EMPTY_NPCS_SEARCH)] },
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

  const panel = (
    <>
      <SearchQuickFilters
        store={savedNpcFilters}
        presets={NPC_PRESETS}
        search={search}
        empty={EMPTY_NPCS_SEARCH}
        validate={validateNpcsSearch}
        suggestedName={filters.map((filter) => filter.label).join(" · ")}
        onApply={change}
      />
      <NpcsFilterPanel search={search} onChange={change} />
    </>
  );

  return (
    <SearchPage
      title={t("npcs.title")}
      query={{
        value: query,
        onChange: setQuery,
        label: t("search.queryLabel"),
        placeholder: t("npcs.queryPlaceholder"),
      }}
      activeFilters={filters.map((filter) => ({
        key: filter.key,
        label: filter.label,
        onRemove: () => change(filter.clear),
      }))}
      onClearFilters={() =>
        change({ ...EMPTY_NPCS_SEARCH, query: search.query })
      }
      filters={panel}
      toolbar={
        <SortSelect
          value={effectiveNpcSort(search)}
          options={NPC_SORT_OPTIONS}
          labelOf={(sort) => t(`npcs.sortOptions.${sort}`)}
          onChange={(sort) => change({ sort })}
        />
      }
    >
      <NpcResults params={toNpcCatalogParams(search)} query={search.query} />
    </SearchPage>
  );
}
