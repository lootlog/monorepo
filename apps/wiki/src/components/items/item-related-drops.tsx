import { Link } from "@tanstack/react-router";
import {
  type CatalogItemDtoOutput,
  useCatalogControllerGetItems,
} from "@lootlog/client/catalog";
import { ChevronLink } from "@lootlog/ui/components/chevron-link";
import { ArticleSection } from "@/components/article/article-section";
import { ItemLinkGrid } from "@/components/items/item-link-grid";
import { t } from "@/i18n/messages";
import { npcPageParams } from "@/lib/catalog-links";
import {
  relatedDropsQuery,
  relatedDropsSource,
} from "@/lib/catalog-page-queries";

export function ItemRelatedDrops({ item }: { item: CatalogItemDtoOutput }) {
  const source = relatedDropsSource(item);

  const { data } = useCatalogControllerGetItems(
    relatedDropsQuery(source?.key ?? ""),
    { query: { enabled: source !== undefined } },
  );

  if (!source) return null;

  const related = data?.hits.filter(({ id }) => id !== item.id).slice(0, 12);

  if (related?.length === 0) return null;

  return (
    <ArticleSection
      id="item-related-drops"
      title={t("item.relatedTitle", { name: source.name })}
      description={t("item.relatedDescription")}
      action={
        <ChevronLink
          render={<Link to="/npcs/$npcSlug" params={npcPageParams(source)} />}
        >
          {t("item.relatedAll")}
        </ChevronLink>
      }
    >
      <ItemLinkGrid items={related} />
    </ArticleSection>
  );
}
