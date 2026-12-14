import {
  Navigate,
  createFileRoute,
  linkOptions,
  notFound,
  redirect,
} from "@tanstack/react-router";
import {
  type CatalogItemDtoOutput,
  getCatalogControllerGetItemsQueryOptions,
  useCatalogControllerGetItems,
} from "@lootlog/client/catalog";
import { PortalPageHeader } from "@lootlog/ui/components/portal-page-header";
import { itemIconUrl } from "@lootlog/domain/margonem-cdn";
import { ITEM_RARITY_STYLES } from "@lootlog/ui/lib/item-rarity-colors";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { resolveItemRarity } from "@lootlog/domain/item-rarity";
import { cn } from "cn";
import { ItemNotFound } from "@/components/items/item-not-found";
import { CompareButton } from "@/components/comparison/compare-button";
import { EquipButton } from "@/components/equipment/equip-button";
import { FightWithItemButton } from "@/components/equipment/fight-with-item-button";
import { ModifyItemButton } from "@/components/item-creator/modify-item-button";
import { ReportButton } from "@/components/reports/report-button";
import { ItemClassificationButton } from "@/components/items/item-classification-button";
import { ItemDropSources } from "@/components/items/item-drop-sources";
import { ItemFactLinks } from "@/components/items/item-fact-links";
import { ItemPageTooltip } from "@/components/items/item-page-tooltip";
import { ItemRelatedDrops } from "@/components/items/item-related-drops";
import { ItemReferences } from "@/components/items/item-references";
import { ItemVersions } from "@/components/items/item-versions";
import { ItemRevisions } from "@/components/items/item-revisions";
import { ItemElasticLevelSection } from "@/components/items/item-elastic-level-section";
import { ItemReforgeSection } from "@/components/items/item-reforge-section";
import { ItemUpgradeCost } from "@/components/items/item-upgrade-cost";
import { ItemUpgradeSection } from "@/components/items/item-upgrade-section";
import { ItemSocketSections } from "@/components/items/item-socket-sections";
import {
  keepFittingSymbol,
  socketItemsQuery,
  useSocketCatalog,
} from "@/hooks/use-socket-items";
import { renderStatChanges } from "@/components/render-stat-changes";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { useStickyTop } from "@/hooks/use-sticky-top";
import { t } from "@/i18n/messages";
import {
  type ItemPageSearch,
  itemPageParams,
  itemPageSearch,
  readPageSegment,
} from "@/lib/catalog-links";
import {
  itemPageQuery,
  prefetchPageQueries,
  relatedDropsQuery,
  relatedDropsSource,
} from "@/lib/catalog-page-queries";
import { itemLinkPreview, linkPreviewHead } from "@/lib/link-preview";
import { itemForCharacter } from "@lootlog/domain/elastic-level";
import { isCharacterLevel } from "@lootlog/domain/equipment-set";
import { findEquipmentSlot } from "@lootlog/domain/equipment-slots";
import { ITEM_TILE_LABELS } from "@/lib/item-options";
import {
  isUpgradable,
  itemReforges,
  type ItemUpgrade,
  NO_UPGRADE,
  reforgeItem,
  upgradeItemStat,
} from "@lootlog/domain/item-upgrade";
import { decodeItemUpgrade } from "@lootlog/domain/item-upgrade-link";
import { findStatChanges } from "@/lib/stat-changes";
import {
  findChest,
  findComponent,
  findSymbol,
  hasSocket,
} from "@lootlog/domain/item-socket";
import { itemKindSearch } from "@/lib/items-search";
import { EMPTY_ITEMS_SEARCH } from "@/navigation/wiki-navigation";
import { ErrorNotice } from "@lootlog/ui/components/error-notice";
import { WikiPage } from "@/components/layout/wiki-page";
import { ArticleSections } from "@/components/article/article-sections";

export const Route = createFileRoute("/items/$itemSlug")({
  component: ItemRoute,
  loader: async ({ params, location, context: { queryClient } }) => {
    const id = readPageSegment(params.itemSlug)?.id;

    if (id === undefined) throw notFound();

    const data = await queryClient
      .ensureQueryData(
        getCatalogControllerGetItemsQueryOptions(itemPageQuery(id)),
      )
      .catch(() => undefined);

    if (!data) return { item: undefined };

    const item = data.hits[0];

    if (!item) throw notFound();

    if (itemPageParams(item).itemSlug !== params.itemSlug) {
      throw redirect({
        to: "/items/$itemSlug",
        params: itemPageParams(item),
        search: location.search,
        statusCode: 301,
      });
    }

    const source = relatedDropsSource(item);

    const showsSocketItems =
      hasSocket(item) ||
      findSymbol(item.id) !== undefined ||
      findComponent(item.id) !== undefined ||
      findChest(item.id) !== undefined;

    await prefetchPageQueries(
      source
        ? queryClient.prefetchQuery(
            getCatalogControllerGetItemsQueryOptions(
              relatedDropsQuery(source.key),
            ),
          )
        : Promise.resolve(),
      showsSocketItems
        ? queryClient.prefetchQuery(
            getCatalogControllerGetItemsQueryOptions(socketItemsQuery),
          )
        : Promise.resolve(),
    );

    return { item };
  },
  head: ({ loaderData, match }) =>
    loaderData?.item
      ? linkPreviewHead(
          itemLinkPreview(loaderData.item, {
            characterLevel: match.search.level,
            upgrade: searchedUpgrade(match.search),
          }),
          {
            path: `/items/${itemPageParams(loaderData.item).itemSlug}`,
            section: { name: t("navigation.items"), path: "/items" },
          },
        )
      : { meta: [{ title: `${t("meta.itemTitle")} | ${t("meta.title")}` }] },
  notFoundComponent: ItemNotFound,
  validateSearch: (search: {
    reforge?: unknown;
    upgrade?: unknown;
    bonus?: unknown;
    symbol?: unknown;
    level?: unknown;
  }): ItemPageSearch => {
    const characterLevel = Number(search.level);

    const upgrade = decodeItemUpgrade({
      reforge: String(search.reforge ?? ""),
      level: String(search.upgrade ?? ""),
      bonus: String(search.bonus ?? ""),
      symbol: String(search.symbol ?? ""),
    });

    return {
      reforge: undefined,
      upgrade: undefined,
      bonus: undefined,
      symbol: undefined,
      ...itemPageSearch(upgrade ?? NO_UPGRADE),
      level: isCharacterLevel(characterLevel) ? characterLevel : undefined,
    };
  },
});

const searchedUpgrade = ({
  reforge,
  upgrade,
  bonus,
  symbol,
}: ItemPageSearch): ItemUpgrade => ({
  reforge,
  level: upgrade ?? 0,
  bonus,
  symbol,
});

const craftedItem = (
  item: CatalogItemDtoOutput,
  search: ItemPageSearch,
  characterLevel: number | null,
  symbols: Parameters<typeof keepFittingSymbol>[2],
) => {
  const looted = itemForCharacter(item, characterLevel);
  const reforges = itemReforges(looted);
  const reforge = Math.min(search.reforge ?? 0, reforges);
  const reforged = reforgeItem(looted, reforge);
  const canUpgrade = isUpgradable(reforged);

  const upgrade = {
    ...(canUpgrade
      ? keepFittingSymbol(reforged, searchedUpgrade(search), symbols)
      : NO_UPGRADE),
    reforge: reforge || undefined,
  };

  return {
    looted,
    reforges,
    reforge,
    reforged,
    canUpgrade,
    upgrade,
    stat: upgradeItemStat(looted, upgrade),
  };
};

function ItemRoute() {
  const tooltipSticky = useStickyTop();
  const { itemSlug } = Route.useParams();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { set } = useEquipmentSet();
  const id = readPageSegment(itemSlug)?.id;
  const { items: symbols } = useSocketCatalog(search.symbol !== undefined);

  const { data, isError } = useCatalogControllerGetItems(
    itemPageQuery(id ?? 0),
    { query: { enabled: id !== undefined } },
  );

  const item = data?.hits[0];

  if (isError) {
    return (
      <WikiPage>
        <ErrorNotice>{t("catalog.loadError")}</ErrorNotice>
      </WikiPage>
    );
  }

  if (id === undefined || (data && !item)) {
    return <ItemNotFound />;
  }

  if (!item) {
    return (
      <WikiPage>
        <Skeleton className="h-4 w-64" />
        <Skeleton className="h-12 w-96 max-w-full" />
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_21rem]">
          <Skeleton className="h-96 w-full rounded-xl" />
          <Skeleton className="h-96 w-full max-w-sm rounded-xl max-lg:order-first" />
        </div>
      </WikiPage>
    );
  }

  if (itemPageParams(item).itemSlug !== itemSlug) {
    return (
      <Navigate
        to="/items/$itemSlug"
        params={itemPageParams(item)}
        search={search}
        replace
      />
    );
  }

  const { looted, reforges, reforge, reforged, canUpgrade, upgrade, stat } =
    craftedItem(item, search, search.level ?? set.level, symbols);

  const rarity = resolveItemRarity(item.rarity);
  const styles = ITEM_RARITY_STYLES[rarity];
  const typeLabel = item.type ? ITEM_TILE_LABELS.type[item.type] : undefined;
  const slot = findEquipmentSlot(item.type);

  const showUpgrade = (next: ItemUpgrade) =>
    void navigate({
      replace: true,
      resetScroll: false,
      search: (prev) => ({ ...itemPageSearch(next), level: prev.level }),
    });

  return (
    <WikiPage
      as="article"
      className={styles.accent}
      breadcrumbs={[
        {
          label: t("navigation.items"),
          link: linkOptions({ to: "/items", search: EMPTY_ITEMS_SEARCH }),
        },
        ...(typeLabel && item.type
          ? [
              {
                label: typeLabel,
                link: linkOptions({
                  to: "/items",
                  search: {
                    ...EMPTY_ITEMS_SEARCH,
                    ...itemKindSearch(item.type),
                  },
                }),
              },
            ]
          : []),
        { label: item.name },
      ]}
    >
      <PortalPageHeader
        media={
          <span className="flex size-16 shrink-0 items-center justify-center rounded-xl border border-[color-mix(in_oklab,var(--item-rarity)_45%,var(--border))] bg-[radial-gradient(60%_60%_at_50%_50%,color-mix(in_oklab,var(--item-rarity)_25%,var(--background)),var(--background))] md:size-20">
            <img
              src={itemIconUrl(item.icon)}
              alt=""
              width={64}
              height={64}
              className="size-12 [image-rendering:pixelated] md:size-16"
            />
          </span>
        }
        eyebrow={
          <p>
            <span className={cn("font-semibold", styles.label)}>
              {ITEM_TILE_LABELS.rarity[rarity]}
            </span>
            {typeLabel ? (
              <span className="text-muted-foreground"> · {typeLabel}</span>
            ) : null}
            {reforged.lvl > 0 ? (
              <span className="text-muted-foreground tabular-nums">
                {" "}
                · {t("common.levelShort", { level: reforged.lvl })}
              </span>
            ) : null}
          </p>
        }
        title={item.name}
        actions={
          <div
            role="group"
            aria-label={t("item.actions")}
            className="flex flex-wrap gap-2"
          >
            <EquipButton item={item} upgrade={upgrade} />
            <CompareButton item={item} upgrade={upgrade} />
            <FightWithItemButton item={item} upgrade={upgrade} />
            <ModifyItemButton item={item} />
            <ReportButton
              subjectType="ITEM"
              subjectId={item.id}
              name={item.name}
            />
            <ItemClassificationButton item={item} />
          </div>
        }
      />

      <ItemFactLinks item={item} level={reforged.lvl} upgrade={upgrade.level} />

      <div className="grid items-start gap-x-8 gap-y-8 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div
          {...tooltipSticky}
          className="w-full max-w-sm lg:sticky lg:col-start-2 lg:row-start-1"
        >
          <ItemPageTooltip
            item={looted}
            stat={stat}
            renderStat={renderStatChanges(looted.stat, stat)}
          />
        </div>

        <ArticleSections className="lg:col-start-1 lg:row-start-1">
          <ItemDropSources sources={item.droppedBy} />
          <ItemElasticLevelSection
            item={item}
            level={looted.lvl}
            previewLevel={search.level}
            onPreviewLevelChange={(level) =>
              void navigate({
                replace: true,
                resetScroll: false,
                search: (prev) => ({ ...prev, level }),
              })
            }
          />
          {reforges > 0 ? (
            <ItemReforgeSection
              itemLevel={looted.lvl}
              reforges={reforges}
              value={reforge}
              changes={findStatChanges(looted.stat, reforged.stat)}
              onChange={(next) =>
                showUpgrade({ ...upgrade, reforge: next || undefined })
              }
            />
          ) : null}
          {canUpgrade ? (
            <ItemUpgradeSection
              item={reforged}
              upgrade={upgrade}
              changes={findStatChanges(reforged.stat, stat)}
              onChange={showUpgrade}
            />
          ) : slot ? (
            <p className="text-sm text-muted-foreground">
              {t("upgrade.notUpgradable")}
            </p>
          ) : null}
          <ItemSocketSections
            item={reforged}
            upgrade={upgrade}
            onChange={showUpgrade}
          />
          <ItemUpgradeCost item={reforged} level={upgrade.level} />
          <ItemReferences itemId={item.id} />
          <ItemVersions item={item} />
          <ItemRevisions item={item} />
          <ItemRelatedDrops item={item} />
        </ArticleSections>
      </div>
    </WikiPage>
  );
}
