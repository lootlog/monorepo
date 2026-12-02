import { createFileRoute } from "@tanstack/react-router";
import { Option, Schema } from "effect";
import { useCatalogControllerGetItems } from "@lootlog/client/catalog";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { ItemCreator } from "@/components/item-creator/item-creator";
import { useAreTestItemsReadable, useTestItems } from "@/hooks/use-test-items";
import { t } from "@/i18n/messages";
import { wikiPageHead } from "@/lib/link-preview";
import { itemPageQuery } from "@/lib/catalog-page-queries";
import { draftFromCatalogItem, TestItemId } from "@/lib/test-items";
import { ErrorNotice } from "@lootlog/ui/components/error-notice";

const decodeEditedItemId = Schema.decodeUnknownOption(
  Schema.Union([
    TestItemId,
    Schema.NumberFromString.pipe(Schema.decodeTo(TestItemId)),
  ]),
);

const decodeBaseItemId = Schema.decodeUnknownOption(
  Schema.NumberFromString.check(Schema.isInt(), Schema.isGreaterThan(0)),
);

type ItemCreatorSearch = { item?: number; base?: number };

export const Route = createFileRoute("/item-creator")({
  component: ItemCreatorRoute,
  validateSearch: (search: {
    item?: unknown;
    base?: unknown;
  }): ItemCreatorSearch =>
    Option.match(decodeEditedItemId(search.item), {
      onNone: () =>
        Option.match(decodeBaseItemId(String(search.base ?? "")), {
          onNone: () => ({}),
          onSome: (base) => ({ base }),
        }),
      onSome: (item) => ({ item }),
    }),
  head: () =>
    wikiPageHead({
      path: "/item-creator",
      title: t("itemCreator.title"),
      description: t("itemCreator.description"),
      noindex: true,
    }),
});

function ItemCreatorRoute() {
  const { item, base } = Route.useSearch();
  const isReadable = useAreTestItemsReadable();
  const items = useTestItems();
  const edited = items.find((stored) => stored.id === item);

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

  if (
    (item !== undefined && !isReadable) ||
    (base !== undefined && baseItem.isPending)
  ) {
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
      <ItemCreator
        key={edited?.id ?? (based ? `base-${base}` : "new")}
        edited={edited}
        based={based}
      />
    </>
  );
}
