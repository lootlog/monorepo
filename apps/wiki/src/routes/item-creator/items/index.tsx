import { createFileRoute, Link, linkOptions } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@lootlog/ui/components/button";
import { PortalPageHeader } from "@lootlog/ui/components/portal-page-header";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { EmptyNotice } from "@/components/common/empty-notice";
import {
  TEST_ITEM_GRID_CLASS,
  TestItemFolders,
} from "@/components/item-creator/test-item-folders";
import { useEquipTestItem } from "@/hooks/use-equip-test-item";
import { useAreTestItemsReadable, useTestItems } from "@/hooks/use-test-items";
import { t } from "@/i18n/messages";
import { matchesAllWords } from "@/lib/highlight-segments";
import { wikiPageHead } from "@/lib/link-preview";
import { WikiPage } from "@/components/layout/wiki-page";
import { SearchQueryField } from "@/components/common/search-query-field";

export const Route = createFileRoute("/item-creator/items/")({
  component: TestItemsRoute,
  head: () =>
    wikiPageHead({
      path: "/item-creator/items",
      title: t("testItems.title"),
      description: t("testItems.description"),
      noindex: true,
    }),
});

function TestItemsRoute() {
  const isReadable = useAreTestItemsReadable();
  const items = useTestItems();
  const equip = useEquipTestItem();
  const [query, setQuery] = useState("");

  const found = items.filter((item) =>
    matchesAllWords(`${item.name} ${item.folder ?? ""}`, query),
  );

  const list = () => {
    if (!isReadable) {
      return (
        <div aria-busy="true" className={TEST_ITEM_GRID_CLASS}>
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="my-1.5 h-9 rounded-md" />
          ))}
        </div>
      );
    }

    if (items.length === 0) {
      return <EmptyNotice>{t("itemCreator.noSavedItems")}</EmptyNotice>;
    }

    if (found.length === 0) {
      return <EmptyNotice>{t("testItems.noResults")}</EmptyNotice>;
    }

    return <TestItemFolders items={found} equip={equip} />;
  };

  return (
    <WikiPage
      breadcrumbs={[
        {
          label: t("itemCreator.title"),
          link: linkOptions({ to: "/item-creator" }),
        },
        { label: t("testItems.title") },
      ]}
    >
      <PortalPageHeader
        title={t("testItems.title")}
        description={t("testItems.description")}
        actions={
          <Button nativeButton={false} render={<Link to="/item-creator" />}>
            <Plus aria-hidden="true" />
            {t("itemCreator.newItem")}
          </Button>
        }
      />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <SearchQueryField
          className="max-w-md"
          value={query}
          onChange={setQuery}
          label={t("testItems.queryLabel")}
          placeholder={t("testItems.queryPlaceholder")}
        />
        {isReadable && items.length > 0 ? (
          <p
            aria-live="polite"
            className="text-sm text-muted-foreground tabular-nums"
          >
            {t("testItems.count", { shown: found.length, count: items.length })}
          </p>
        ) : null}
      </div>
      {list()}
    </WikiPage>
  );
}
