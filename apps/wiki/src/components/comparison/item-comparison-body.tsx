import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Search, Trash2 } from "lucide-react";
import type { CatalogItemDto } from "@lootlog/client/catalog";
import type { ItemUpgrade } from "@lootlog/domain/item-upgrade";
import { Button } from "@lootlog/ui/components/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
} from "@lootlog/ui/components/empty";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { ItemComparisonTable } from "@/components/comparison/item-comparison-table";
import { t } from "@/i18n/messages";
import { MAX_COMPARED_ITEMS } from "@/lib/item-comparison";
import { EMPTY_ITEMS_SEARCH } from "@/navigation/wiki-navigation";

type ItemComparisonBodyProps = {
  slots: number;
  compared: ReadonlyArray<{ item: CatalogItemDto; upgrade: ItemUpgrade }>;
  isLoaded: boolean;
  onClear: () => void;
};

const searchItemsButton = (label: ReactNode, className?: string) => (
  <Button
    variant="outline"
    size="sm"
    className={className}
    icon={<Search />}
    render={<Link to="/items" search={EMPTY_ITEMS_SEARCH} />}
    nativeButton={false}
  >
    {label}
  </Button>
);

export function ItemComparisonBody({
  slots,
  compared,
  isLoaded,
  onClear,
}: ItemComparisonBodyProps) {
  if (slots === 0) {
    return (
      <Empty>
        <EmptyDescription>{t("comparison.empty")}</EmptyDescription>
        <EmptyContent>
          {searchItemsButton(t("comparison.searchItems"))}
        </EmptyContent>
      </Empty>
    );
  }

  if (compared.length > 0) {
    return (
      <>
        <ItemComparisonTable items={compared} />
        {slots < MAX_COMPARED_ITEMS
          ? searchItemsButton(
              t("comparison.addMore", { count: MAX_COMPARED_ITEMS - slots }),
              "self-start",
            )
          : null}
      </>
    );
  }

  if (!isLoaded) return <Skeleton className="h-96 w-full rounded-xl" />;

  return (
    <Empty>
      <EmptyDescription>{t("comparison.notFound")}</EmptyDescription>
      <EmptyContent className="flex-row flex-wrap justify-center gap-2">
        <Button variant="outline" size="sm" icon={<Trash2 />} onClick={onClear}>
          {t("comparison.clear")}
        </Button>
        {searchItemsButton(t("comparison.searchItems"))}
      </EmptyContent>
    </Empty>
  );
}
