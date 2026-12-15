import { Link } from "@tanstack/react-router";
import type { UserEquipmentSetResponseDto } from "@lootlog/client/main";
import { ArticleSection } from "@/components/article/article-section";
import { CatalogItemTile } from "@/components/catalog/catalog-item-tile";
import { t } from "@/i18n/messages";
import {
  decodeEquipmentSet,
  EQUIPMENT_SET_PARAM,
} from "@lootlog/domain/equipment-set";
import { savedSetSummary } from "@/lib/saved-set-summary";
import { type TestItem, testItemCatalogItem } from "@/lib/test-items";
import { cn } from "cn";
import { ITEM_GRID_CLASS, ITEM_ROW_CLASS } from "@/lib/item-list-layout";

const LINK =
  "truncate text-sm font-semibold text-foreground outline-none hover:underline focus-visible:underline";

export function ItemReferencesList({
  sets,
  testItems,
}: {
  sets: readonly UserEquipmentSetResponseDto[];
  testItems: readonly TestItem[];
}) {
  if (sets.length === 0 && testItems.length === 0) return null;

  return (
    <ArticleSection
      id="item-references"
      title={t("item.referencesTitle")}
      description={t("item.referencesDescription")}
    >
      <div className="flex flex-col gap-4">
        {sets.length > 0 ? (
          <section className="flex flex-col gap-2">
            <h3 className="text-xs text-muted-foreground">
              {t("savedSets.title")}
            </h3>
            <ul
              className={cn(
                ITEM_GRID_CLASS,
                "grid-cols-[repeat(auto-fill,minmax(min(15rem,100%),1fr))]",
              )}
            >
              {sets.map((saved) => (
                <li key={saved.id} data-list-tile className={ITEM_ROW_CLASS}>
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <a
                      href={`/set?${new URLSearchParams({ [EQUIPMENT_SET_PARAM]: saved.code })}`}
                      className={LINK}
                    >
                      {saved.name}
                    </a>
                    <span className="truncate text-xs text-muted-foreground">
                      {savedSetSummary(decodeEquipmentSet(saved.code))}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {testItems.length > 0 ? (
          <section className="flex flex-col gap-2">
            <h3 className="text-xs text-muted-foreground">
              {t("item.referencesTestItems")}
            </h3>
            <ul
              className={cn(
                ITEM_GRID_CLASS,
                "grid-cols-[repeat(auto-fill,minmax(min(15rem,100%),1fr))]",
              )}
            >
              {testItems.map((testItem) => (
                <li key={testItem.id} data-list-tile className={ITEM_ROW_CLASS}>
                  <CatalogItemTile item={testItemCatalogItem(testItem)} />
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <Link
                      to="/item-creator/items/$itemId"
                      params={{ itemId: testItem.id }}
                      className={LINK}
                    >
                      {testItem.name}
                    </Link>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {t("common.levelShort", { level: testItem.item.level })}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </ArticleSection>
  );
}
