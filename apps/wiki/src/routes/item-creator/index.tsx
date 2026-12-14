import { createFileRoute } from "@tanstack/react-router";
import { Option, Schema } from "effect";
import { useCatalogControllerGetItems } from "@lootlog/client/catalog";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { ErrorNotice } from "@lootlog/ui/components/error-notice";
import { ItemCreator } from "@/components/item-creator/item-creator";
import { WORKBENCH_LAYOUT } from "@/components/layout/wiki-layout-options";
import { t } from "@/i18n/messages";
import { itemPageQuery } from "@/lib/catalog-page-queries";
import { wikiPageHead } from "@/lib/link-preview";
import { draftFromCatalogItem } from "@/lib/test-items";

const decodeBaseItemId = Schema.decodeUnknownOption(
  Schema.NumberFromString.check(Schema.isInt(), Schema.isGreaterThan(0)),
);

export const Route = createFileRoute("/item-creator/")({
  component: NewItemRoute,
  staticData: { wikiLayout: WORKBENCH_LAYOUT },
  validateSearch: (search: { base?: unknown }): { base?: number } =>
    Option.match(decodeBaseItemId(String(search.base ?? "")), {
      onNone: () => ({}),
      onSome: (base) => ({ base }),
    }),
  head: () =>
    wikiPageHead({
      path: "/item-creator",
      title: t("itemCreator.title"),
      description: t("itemCreator.description"),
      noindex: true,
    }),
});

function NewItemRoute() {
  const { base } = Route.useSearch();

  const baseItem = useCatalogControllerGetItems(itemPageQuery(base ?? 0), {
    query: { enabled: base !== undefined },
  });

  const baseHit = baseItem.data?.hits[0];
  const based = baseHit ? draftFromCatalogItem(baseHit) : undefined;

  if (base !== undefined && baseItem.isError) {
    return (
      <div className="pt-3">
        <h1 className="sr-only">{t("itemCreator.title")}</h1>
        <ErrorNotice className="py-6">{t("catalog.loadError")}</ErrorNotice>
      </div>
    );
  }

  if (base !== undefined && baseItem.isPending) {
    return (
      <div className="pt-3">
        <h1 className="sr-only">{t("itemCreator.title")}</h1>
        <Skeleton className="h-[calc(100dvh-6rem)] w-full rounded-xl" />
      </div>
    );
  }

  return (
    <>
      <h1 className="sr-only">{t("itemCreator.title")}</h1>
      <ItemCreator key={based ? `base-${base}` : "new"} based={based} />
    </>
  );
}
