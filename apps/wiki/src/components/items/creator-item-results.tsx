import type { ReactNode } from "react";
import type { CatalogItemDtoOutput } from "@lootlog/client/catalog";
import { formatNumber } from "@lootlog/domain/locale";
import { CatalogItemGrid } from "@/components/catalog/catalog-item-grid";
import { SearchResultsSection } from "@/components/common/search-results-section";
import { t } from "@/i18n/messages";

export function CreatorItemResults({
  items,
  query,
  maxLevel,
  filters,
}: {
  items: readonly CatalogItemDtoOutput[];
  query: string;
  maxLevel: number | undefined;
  filters?: ReactNode;
}) {
  return (
    <SearchResultsSection
      id="creator-items-results"
      summary={t("items.creatorResults", { count: formatNumber(items.length) })}
      filters={filters}
    >
      <CatalogItemGrid
        items={items}
        isError={false}
        placeholders={0}
        emptyLabel={t("search.noResults")}
        highlight={query}
        maxLevel={maxLevel}
        showSource={false}
      />
    </SearchResultsSection>
  );
}
