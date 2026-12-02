import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus, Search } from "lucide-react";
import { useState } from "react";
import { Button } from "@lootlog/ui/components/button";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@lootlog/ui/components/input-group";
import { PortalPageHeader } from "@lootlog/ui/components/portal-page-header";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { EmptyNotice } from "@/components/common/empty-notice";
import { TestItemFolders } from "@/components/item-creator/test-item-folders";
import { useEquipTestItem } from "@/hooks/use-equip-test-item";
import { useAreTestItemsReadable, useTestItems } from "@/hooks/use-test-items";
import { t } from "@/i18n/messages";
import { matchesAllWords } from "@/lib/highlight-segments";
import { wikiPageHead } from "@/lib/link-preview";

export const Route = createFileRoute("/item-creator_/items")({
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
    if (!isReadable) return <Skeleton className="h-64 w-full rounded-xl" />;

    if (items.length === 0) {
      return <EmptyNotice>{t("itemCreator.noSavedItems")}</EmptyNotice>;
    }

    if (found.length === 0) {
      return <EmptyNotice>{t("testItems.noResults")}</EmptyNotice>;
    }

    return <TestItemFolders items={found} equip={equip} />;
  };

  return (
    <div className="flex flex-col gap-6 py-6">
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
        <InputGroup size="lg" className="max-w-md min-w-48 flex-1">
          <InputGroupAddon>
            <Search aria-hidden="true" />
          </InputGroupAddon>
          <InputGroupInput
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label={t("testItems.queryLabel")}
            placeholder={t("testItems.queryPlaceholder")}
          />
        </InputGroup>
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
    </div>
  );
}
