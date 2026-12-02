import { createFileRoute, stripSearchParams } from "@tanstack/react-router";
import { Search, UserRound } from "lucide-react";
import { startTransition } from "react";
import { Button } from "@lootlog/ui/components/button";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@lootlog/ui/components/input-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@lootlog/ui/components/select";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@lootlog/ui/components/toggle-group";
import { ActiveFilterChips } from "@/components/common/active-filter-chips";
import { FiltersAside } from "@/components/common/filters-aside";
import { FiltersSheet } from "@/components/common/filters-sheet";
import { CreatorItemResults } from "@/components/items/creator-item-results";
import { ItemResults } from "@/components/items/item-results";
import { ItemsFilterPanel } from "@/components/items/items-filter-panel";
import { useDebouncedQuery } from "@/hooks/use-debounced-query";
import { useTestItems } from "@/hooks/use-test-items";
import { creatorItemsMatching } from "@/lib/creator-item-search";
import { testItemCatalogItem } from "@/lib/test-items";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { t } from "@/i18n/messages";
import {
  activeScopeTab,
  effectiveScope,
  effectiveSort,
  ITEM_SCOPE_TABS,
  type ItemsSearch,
  joinList,
  SORT_OPTIONS,
  splitList,
  toCatalogParams,
  validateItemsSearch,
} from "@/lib/items-search";
import {
  itemResultsQueryOptions,
  prefetchPageQueries,
} from "@/lib/catalog-page-queries";
import { wikiPageHead } from "@/lib/link-preview";
import { findMargonemWorld } from "@lootlog/domain/margonem-worlds";
import { EMPTY_ITEMS_SEARCH } from "@/navigation/wiki-navigation";

const LIST_FILTERS = [
  {
    key: "professions",
    label: (value: string) => t(`filters.professions.${value}`),
  },
  { key: "rarities", label: (value: string) => t(`itemRarity.${value}`) },
  {
    key: "bonuses",
    label: (value: string) => t(`legendaryBonus.${value}`),
  },
  { key: "bosses", label: (value: string) => t(`npcTypes.${value}`) },
  { key: "stats", label: (value: string) => t(`filters.statOptions.${value}`) },
  { key: "types", label: (value: string) => t(`itemType.${value}`) },
] as const;

type ActiveFilter = {
  key: string;
  label: string;
  clear: Partial<ItemsSearch>;
};

const activeFilters = (search: ItemsSearch): ActiveFilter[] => [
  ...(search.slot
    ? [{ key: "slot", label: t(`slots.${search.slot}`), clear: { slot: "" } }]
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
  ...(search.world
    ? [
        {
          key: "world",
          label: t("filters.worldChip", {
            world: findMargonemWorld(search.world)?.name ?? search.world,
          }),
          clear: { world: "" },
        },
      ]
    : []),
  ...(search.events
    ? [
        {
          key: "events",
          label: t(`filters.eventOptions.${search.events}`),
          clear: { events: "" },
        },
      ]
    : []),
  ...(search.source
    ? [
        {
          key: "source",
          label: t(`filters.sourceChips.${search.source}`),
          clear: { source: "" },
        },
      ]
    : []),
  ...(search.scope === "crafting"
    ? [
        {
          key: "crafting",
          label: t("filters.crafting"),
          clear: { scope: "other" },
        },
      ]
    : []),
  ...LIST_FILTERS.flatMap(({ key, label }) => {
    const values = splitList(search[key]);

    return values.map((value) => ({
      key: `${key}-${value}`,
      label: label(value),
      clear: { [key]: joinList(values.filter((current) => current !== value)) },
    }));
  }),
];

export const Route = createFileRoute("/items")({
  component: ItemsRoute,
  loaderDeps: ({ search }) => ({
    params: toCatalogParams(search),
    onlyCreator: search.source === "creator",
  }),
  loader: ({ deps, context: { queryClient } }) =>
    deps.onlyCreator
      ? undefined
      : prefetchPageQueries(
          queryClient.prefetchInfiniteQuery(
            itemResultsQueryOptions(deps.params),
          ),
        ),
  head: () =>
    wikiPageHead({
      path: "/items",
      title: t("meta.itemsTitle"),
      description: t("meta.itemsDescription"),
    }),
  validateSearch: validateItemsSearch,
  search: { middlewares: [stripSearchParams(EMPTY_ITEMS_SEARCH)] },
});

function ItemsRoute() {
  const navigate = Route.useNavigate();
  const search = Route.useSearch();
  const { set } = useEquipmentSet();

  const change = (update: Partial<ItemsSearch>) =>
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
  const params = toCatalogParams(search);
  const testItems = useTestItems();

  const creatorItems =
    search.source === "catalog"
      ? []
      : creatorItemsMatching(testItems.map(testItemCatalogItem), params);

  const scope = effectiveScope(search);
  const currentScopeTab = activeScopeTab(scope);

  const character = {
    professions: set.profession ?? "",
    maxLevel: set.level ?? undefined,
  };

  const hasCharacter = set.profession !== null || set.level !== null;

  const isForCharacter =
    hasCharacter &&
    search.professions === character.professions &&
    search.maxLevel === character.maxLevel;

  const panel = (
    <ItemsFilterPanel
      search={search}
      onChange={change}
      hasCreatorItems={testItems.length > 0}
    />
  );

  const chips = (
    <ActiveFilterChips
      filters={filters.map((filter) => ({
        key: filter.key,
        label: filter.label,
        onRemove: () => change(filter.clear),
      }))}
      onClearAll={() => change({ ...EMPTY_ITEMS_SEARCH, query: search.query })}
    />
  );

  return (
    <div className="grid items-start md:grid-cols-[17rem_minmax(0,1fr)]">
      <FiltersAside count={filters.length}>{panel}</FiltersAside>

      <div className="flex min-w-0 flex-col gap-4 py-6 md:pl-6">
        <h1 className="sr-only">{t("items.title")}</h1>

        <div className="flex flex-wrap items-center gap-2">
          <InputGroup size="lg" className="min-w-48 flex-1">
            <InputGroupAddon>
              <Search aria-hidden="true" />
            </InputGroupAddon>
            <InputGroupInput
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label={t("search.queryLabel")}
              placeholder={t("search.queryPlaceholder")}
            />
          </InputGroup>
          <Select
            value={effectiveSort(search)}
            onValueChange={(sort) => {
              if (sort !== null) change({ sort });
            }}
            items={SORT_OPTIONS.map((value) => ({
              value,
              label: t(`filters.sortOptions.${value}`),
            }))}
          >
            <SelectTrigger
              size="lg"
              className="w-44"
              aria-label={t("filters.sort")}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SORT_OPTIONS.map((value) => (
                <SelectItem key={value} value={value}>
                  {t(`filters.sortOptions.${value}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {hasCharacter ? (
            <Button
              type="button"
              variant={isForCharacter ? "secondary" : "outline"}
              size="lg"
              aria-pressed={isForCharacter}
              title={t("filters.forCharacterTitle")}
              onClick={() => {
                if (isForCharacter) {
                  change({ professions: "", maxLevel: undefined });

                  return;
                }

                const next: Partial<ItemsSearch> = { ...character };

                if (scope === "other" || scope === "crafting") {
                  next.scope = search.query.trim() ? "equipment" : "";
                  next.types = "";
                }

                change(next);
              }}
            >
              <UserRound aria-hidden="true" />
              <span className="max-sm:sr-only">
                {t("filters.forCharacter")}
              </span>
            </Button>
          ) : null}
          <FiltersSheet count={filters.length}>{panel}</FiltersSheet>
        </div>
        <ToggleGroup
          aria-label={t("filters.scope")}
          variant="outline"
          size="sm"
          spacing={1.5}
          className="flex-wrap"
          value={[currentScopeTab]}
          onValueChange={([pressed]) => {
            const next = ITEM_SCOPE_TABS.find((value) => value === pressed);

            if (!next) return;

            if (next === "equipment") {
              change({
                scope: search.query.trim() ? "equipment" : "",
                types: "",
              });
            } else if (next === "other") {
              change({ scope: "other", slot: "" });
            } else {
              change({ scope: search.query.trim() ? "" : "all" });
            }
          }}
        >
          {ITEM_SCOPE_TABS.map((value) => (
            <ToggleGroupItem key={value} value={value}>
              {t(`filters.scopeOptions.${value}`)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        {search.source === "creator" ? (
          <CreatorItemResults
            items={creatorItems}
            query={search.query}
            maxLevel={params.maxLevel}
            filters={chips}
          />
        ) : (
          <>
            {creatorItems.length > 0 ? (
              <CreatorItemResults
                items={creatorItems}
                query={search.query}
                maxLevel={params.maxLevel}
              />
            ) : null}
            <ItemResults params={params} query={search.query} filters={chips} />
          </>
        )}
      </div>
    </div>
  );
}
