import { createFileRoute, notFound } from "@tanstack/react-router";
import { Option, Schema } from "effect";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { ItemCreator } from "@/components/item-creator/item-creator";
import { WORKBENCH_LAYOUT } from "@/components/layout/wiki-layout-options";
import { useAreTestItemsReadable, useTestItems } from "@/hooks/use-test-items";
import { t } from "@/i18n/messages";
import { wikiPageHead } from "@/lib/link-preview";
import { TestItemId } from "@/lib/test-items";

const decodeTestItemId = Schema.decodeUnknownOption(
  Schema.NumberFromString.pipe(Schema.decodeTo(TestItemId)),
);

export const Route = createFileRoute("/item-creator/items/$itemId")({
  component: EditedItemRoute,
  staticData: { wikiLayout: WORKBENCH_LAYOUT },
  params: {
    parse: ({ itemId }) =>
      Option.match(decodeTestItemId(itemId), {
        onNone: () => {
          throw notFound();
        },
        onSome: (id) => ({ itemId: id }),
      }),
    stringify: ({ itemId }) => ({ itemId: String(itemId) }),
  },
  head: ({ params }) =>
    wikiPageHead({
      path: `/item-creator/items/${params.itemId}`,
      title: t("itemCreator.title"),
      description: t("itemCreator.description"),
      noindex: true,
    }),
});

function EditedItemRoute() {
  const { itemId } = Route.useParams();
  const isReadable = useAreTestItemsReadable();
  const edited = useTestItems().find((stored) => stored.id === itemId);

  if (!isReadable) {
    return (
      <div className="pt-3">
        <h1 className="sr-only">{t("itemCreator.title")}</h1>
        <Skeleton className="h-[calc(100dvh-6rem)] w-full rounded-xl" />
      </div>
    );
  }

  if (!edited) throw notFound();

  return (
    <>
      <h1 className="sr-only">{t("itemCreator.title")}</h1>
      <ItemCreator key={edited.id} edited={edited} />
    </>
  );
}
