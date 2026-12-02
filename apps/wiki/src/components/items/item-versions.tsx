import {
  type CatalogItemDtoOutput,
  useCatalogControllerGetItems,
} from "@lootlog/client/catalog";
import { ArticleSection } from "@/components/article/article-section";
import { ItemLinkGrid } from "@/components/items/item-link-grid";
import { t } from "@/i18n/messages";
import { itemSeriesQuery, otherItemVersions } from "@/lib/item-series";

export function ItemVersions({ item }: { item: CatalogItemDtoOutput }) {
  const { data } = useCatalogControllerGetItems(itemSeriesQuery(item.name));
  const versions = data && otherItemVersions(item, data.hits);

  if (versions?.length === 0) return null;

  return (
    <ArticleSection
      id="item-versions"
      title={t("item.versionsTitle")}
      description={t("item.versionsDescription")}
      count={versions && versions.length > 1 ? versions.length : undefined}
    >
      <ItemLinkGrid items={versions} />
    </ArticleSection>
  );
}
