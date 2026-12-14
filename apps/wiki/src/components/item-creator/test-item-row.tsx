import { Link } from "@tanstack/react-router";
import { resolveItemRarity } from "@lootlog/domain/item-rarity";
import { ITEM_RARITY_STYLES } from "@lootlog/ui/lib/item-rarity-colors";
import { cn } from "cn";
import type { TestItemEquip } from "@/hooks/use-equip-test-item";
import { t } from "@/i18n/messages";
import { ITEM_TILE_LABELS } from "@/lib/item-options";
import { CatalogItemTile } from "@/components/catalog/catalog-item-tile";
import { CompareButton } from "@/components/comparison/compare-button";
import { type TestItem, testItemCatalogItem } from "@/lib/test-items";
import { TestItemMenu } from "./test-item-menu";
import { Hint } from "@/components/common/hint";

type TestItemRowProps = {
  item: TestItem;
  isEdited: boolean;
  equip: TestItemEquip;
  onRemoved: () => void;
};

export function TestItemRow({
  item,
  isEdited,
  equip,
  onRemoved,
}: TestItemRowProps) {
  const rarity = resolveItemRarity(item.item.rarity);
  const catalogItem = testItemCatalogItem(item);

  return (
    <li
      className={cn(
        "flex items-center gap-1 rounded-lg pr-1 transition-colors duration-150 motion-reduce:transition-none",
        isEdited ? "bg-primary/12" : "hover:bg-accent/50",
      )}
    >
      <span className="shrink-0 py-1.5 pl-1">
        <CatalogItemTile item={catalogItem} />
      </span>
      <Hint label={t("itemCreator.edit", { name: item.name })}>
        <Link
          to="/item-creator/items/$itemId"
          params={{ itemId: item.id }}
          aria-current={isEdited ? "page" : undefined}
          className="flex min-w-0 flex-1 flex-col gap-0.5 self-stretch justify-center rounded-md px-1.5 outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span
            className={cn(
              "truncate text-sm font-medium",
              ITEM_RARITY_STYLES[rarity].label,
            )}
          >
            {item.name}
          </span>
          <span className="truncate text-xs text-muted-foreground">
            {t("common.levelShort", { level: item.item.level })} ·{" "}
            {ITEM_TILE_LABELS.type[item.item.type] ?? item.item.type}
          </span>
        </Link>
      </Hint>
      <CompareButton item={catalogItem} compact />
      <TestItemMenu item={item} equip={equip} onRemoved={onRemoved} />
    </li>
  );
}
