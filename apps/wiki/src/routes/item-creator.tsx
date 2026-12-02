import { createFileRoute } from "@tanstack/react-router";
import { Option, Schema } from "effect";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { AccessState } from "@/components/common/access-state";
import { ItemCreator } from "@/components/item-creator/item-creator";
import { useTesterAccess, useTestItems } from "@/hooks/use-test-items";
import { t } from "@/i18n/messages";
import { wikiPageHead } from "@/lib/link-preview";
import { TestItemId } from "@/lib/test-items";

const decodeEditedItemId = Schema.decodeUnknownOption(
  Schema.Union([
    TestItemId,
    Schema.NumberFromString.pipe(Schema.decodeTo(TestItemId)),
  ]),
);

export const Route = createFileRoute("/item-creator")({
  component: ItemCreatorRoute,
  validateSearch: (search: { item?: unknown }): { item?: number } =>
    Option.match(decodeEditedItemId(search.item), {
      onNone: () => ({}),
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
  const { item } = Route.useSearch();
  const { canTest, isPending, isSignedIn } = useTesterAccess();
  const items = useTestItems();
  const edited = items.find((stored) => stored.id === item);

  if (isPending) {
    return (
      <div className="pt-3">
        <h1 className="sr-only">{t("itemCreator.title")}</h1>
        <Skeleton className="h-[calc(100dvh-6rem)] w-full rounded-xl" />
      </div>
    );
  }

  if (!canTest) {
    return (
      <AccessState
        isSignedIn={isSignedIn}
        signedOutDescription={t("itemCreator.signInRequired")}
        forbiddenDescription={t("itemCreator.testersOnly")}
      />
    );
  }

  return (
    <>
      <h1 className="sr-only">{t("itemCreator.title")}</h1>
      <ItemCreator key={edited?.id ?? "new"} edited={edited} />
    </>
  );
}
