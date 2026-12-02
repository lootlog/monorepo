import type { ReactNode } from "react";
import type { CatalogItemDtoOutput } from "@lootlog/client/catalog";
import { formatNumber } from "@lootlog/domain/locale";
import { CatalogItemGrid } from "@/components/catalog/catalog-item-grid";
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
    <section
      aria-labelledby="creator-items-results"
      className="flex flex-col gap-3"
    >
      <div className="flex min-h-7 flex-wrap items-center gap-x-3 gap-y-1.5">
        <h2
          id="creator-items-results"
          aria-live="polite"
          className="text-sm font-semibold text-foreground tabular-nums"
        >
          {t("items.creatorResults", { count: formatNumber(items.length) })}
        </h2>
        {filters}
      </div>
      <CatalogItemGrid
        items={items}
        isError={false}
        placeholders={0}
        emptyLabel={t("search.noResults")}
        highlight={query}
        maxLevel={maxLevel}
        showSource={false}
      />
    </section>
  );
}
