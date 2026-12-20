import { createFileRoute } from "@tanstack/react-router";
import { BROWSER_LAYOUT } from "@/components/layout/wiki-layout-options";
import { Trash2 } from "lucide-react";
import { Button } from "@lootlog/ui/components/button";
import { ShareLinkButton } from "@/components/common/share-link-button";
import { ItemComparisonBody } from "@/components/comparison/item-comparison-body";
import { useItemComparison } from "@/contexts/item-comparison-context";
import { PortalPageHeader } from "@lootlog/ui/components/portal-page-header";
import { t } from "@/i18n/messages";
import { wikiPageHead } from "@/lib/link-preview";
import { useCatalogItemsById } from "@/hooks/use-catalog-items-by-id";
import {
  encodeItemComparison,
  ITEM_COMPARISON_PARAM,
  MAX_COMPARED_ITEMS,
} from "@/lib/item-comparison";
import { ErrorNotice } from "@lootlog/ui/components/error-notice";
import { WikiPage } from "@/components/layout/wiki-page";
import { Hint } from "@/components/common/hint";

export const Route = createFileRoute("/compare")({
  component: CompareRoute,
  staticData: { wikiLayout: BROWSER_LAYOUT },
  head: () =>
    wikiPageHead({
      path: "/compare",
      title: t("comparison.metaTitle"),
      description: t("meta.description"),
      noindex: true,
    }),
});

function CompareRoute() {
  const { items, clear } = useItemComparison();
  const ids = items.map(({ id }) => id);

  const { itemsById, isError, isLoaded } = useCatalogItemsById(ids);

  const compared = items.flatMap(({ id, upgrade }) => {
    const item = itemsById.get(id);

    return item ? [{ item, upgrade }] : [];
  });

  return (
    <WikiPage>
      <PortalPageHeader
        title={t("comparison.title")}
        description={t("comparison.description", { count: MAX_COMPARED_ITEMS })}
        actions={
          items.length > 0 ? (
            <>
              <ShareLinkButton
                path="/compare"
                params={{
                  [ITEM_COMPARISON_PARAM]: encodeItemComparison(items),
                }}
              />
              <Hint label={t("comparison.clear")}>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("comparison.clear")}
                  onClick={clear}
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </Hint>
            </>
          ) : null
        }
      />

      {isError ? <ErrorNotice>{t("catalog.loadError")}</ErrorNotice> : null}
      {isError && compared.length === 0 ? null : (
        <ItemComparisonBody
          slots={items.length}
          compared={compared}
          isLoaded={isLoaded}
          onClear={clear}
        />
      )}
    </WikiPage>
  );
}
